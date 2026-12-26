import crypto from "node:crypto";
import net from "node:net";
import tls from "node:tls";

export interface WsPubSubEnvelope {
  originId: string;
  matchId: string;
  kind: "ball" | "event";
  seq?: number;
  payload: Record<string, unknown>;
}

type EnvelopeHandler = (envelope: WsPubSubEnvelope) => void;

const WS_CHANNEL = "krikbuzz:ws:fanout";

/**
 * Encode a Redis command array as a RESP2 multibulk payload.
 */
export function encodeRespCommand(args: string[]): string {
  const parts = [`*${args.length}\r\n`];
  for (const arg of args) {
    const byteLen = Buffer.byteLength(arg, "utf8");
    parts.push(`$${byteLen}\r\n${arg}\r\n`);
  }
  return parts.join("");
}

/**
 * Incrementally parse RESP2 array messages from a TCP/TLS stream buffer.
 * Returns parsed array frames and the remaining unparsed byte offset.
 */
export function parseRespFrames(buffer: Buffer): {
  frames: string[][];
  remainder: Buffer;
} {
  const frames: string[][] = [];
  let offset = 0;

  while (offset < buffer.length) {
    const startOffset = offset;
    const prefix = String.fromCharCode(buffer[offset]);

    if (prefix === "+" || prefix === "-" || prefix === ":") {
      const lineEnd = buffer.indexOf("\r\n", offset);
      if (lineEnd === -1) break;
      offset = lineEnd + 2;
      continue;
    }

    if (prefix !== "*") {
      const lineEnd = buffer.indexOf("\r\n", offset);
      if (lineEnd === -1) break;
      offset = lineEnd + 2;
      continue;
    }

    const headerEnd = buffer.indexOf("\r\n", offset);
    if (headerEnd === -1) break;

    const itemCount = Number(buffer.toString("utf8", offset + 1, headerEnd));
    offset = headerEnd + 2;

    if (!Number.isInteger(itemCount) || itemCount < 0) {
      continue;
    }

    const items: string[] = [];
    let incomplete = false;

    for (let i = 0; i < itemCount; i++) {
      if (offset >= buffer.length) {
        incomplete = true;
        break;
      }

      const itemPrefix = String.fromCharCode(buffer[offset]);
      const itemLineEnd = buffer.indexOf("\r\n", offset);
      if (itemLineEnd === -1) {
        incomplete = true;
        break;
      }

      if (itemPrefix === "$") {
        const len = Number(buffer.toString("utf8", offset + 1, itemLineEnd));
        offset = itemLineEnd + 2;

        if (len < 0) {
          items.push("");
          continue;
        }

        if (offset + len + 2 > buffer.length) {
          incomplete = true;
          break;
        }

        items.push(buffer.toString("utf8", offset, offset + len));
        offset += len + 2;
      } else {
        items.push(buffer.toString("utf8", offset + 1, itemLineEnd));
        offset = itemLineEnd + 2;
      }
    }

    if (incomplete) {
      offset = startOffset;
      break;
    }

    frames.push(items);
  }

  return {
    frames,
    remainder: buffer.subarray(offset),
  };
}

/**
 * Lightweight Redis Pub/Sub bridge for multi-instance WebSocket scaling (G1).
 * Uses separate publisher and subscriber TCP/TLS sockets when REDIS_URL is set,
 * and falls back cleanly to single-instance local fan-out otherwise.
 */
class RedisWsPubSub {
  readonly instanceId = crypto.randomUUID();
  private pubSocket: net.Socket | tls.TLSSocket | null = null;
  private subSocket: net.Socket | tls.TLSSocket | null = null;
  private handler: EnvelopeHandler | null = null;
  private started = false;

  isEnabled(): boolean {
    return Boolean(process.env.REDIS_URL);
  }

  start(onEnvelope: EnvelopeHandler) {
    this.handler = onEnvelope;
    if (this.started || !process.env.REDIS_URL) return;
    this.started = true;
    this.connectSubscriber(process.env.REDIS_URL);
    this.connectPublisher(process.env.REDIS_URL);
  }

  publish(
    matchId: string,
    kind: "ball" | "event",
    payload: Record<string, unknown>,
    seq?: number,
  ) {
    if (!this.pubSocket || this.pubSocket.destroyed || !this.pubSocket.writable) {
      return;
    }

    const envelope: WsPubSubEnvelope = {
      originId: this.instanceId,
      matchId,
      kind,
      seq,
      payload,
    };

    const frame = encodeRespCommand([
      "PUBLISH",
      WS_CHANNEL,
      JSON.stringify(envelope),
    ]);
    this.pubSocket.write(frame);
  }

  private createSocket(redisUrl: string): net.Socket | tls.TLSSocket {
    const parsed = new URL(redisUrl);
    const port = Number(parsed.port) || 6379;
    const host = parsed.hostname;
    const useTls = parsed.protocol === "rediss:";

    const socket = useTls
      ? tls.connect({ host, port, servername: host })
      : net.connect({ host, port });

    socket.on("connect", () => {
      if (parsed.password) {
        const authArgs = parsed.username
          ? ["AUTH", decodeURIComponent(parsed.username), decodeURIComponent(parsed.password)]
          : ["AUTH", decodeURIComponent(parsed.password)];
        socket.write(encodeRespCommand(authArgs));
      }
    });

    return socket;
  }

  private connectPublisher(redisUrl: string) {
    const socket = this.createSocket(redisUrl);
    this.pubSocket = socket;

    socket.on("error", (err) => {
      console.error("[Redis PubSub] Publisher socket error:", err.message);
    });

    socket.on("close", () => {
      this.pubSocket = null;
      if (this.started) {
        setTimeout(() => this.connectPublisher(redisUrl), 3000);
      }
    });
  }

  private connectSubscriber(redisUrl: string) {
    const socket = this.createSocket(redisUrl);
    this.subSocket = socket;
    let buffer: Buffer = Buffer.alloc(0);

    socket.on("connect", () => {
      socket.write(encodeRespCommand(["SUBSCRIBE", WS_CHANNEL]));
    });

    socket.on("data", (chunk: Buffer) => {
      buffer = Buffer.concat([buffer, chunk]);
      const { frames, remainder } = parseRespFrames(buffer);
      buffer = Buffer.from(remainder);

      for (const frame of frames) {
        if (frame[0] === "message" && frame[1] === WS_CHANNEL && frame[2]) {
          try {
            const envelope = JSON.parse(frame[2]) as WsPubSubEnvelope;
            if (envelope.originId !== this.instanceId && this.handler) {
              this.handler(envelope);
            }
          } catch (err) {
            console.error("[Redis PubSub] Invalid message payload:", err);
          }
        }
      }
    });

    socket.on("error", (err) => {
      console.error("[Redis PubSub] Subscriber socket error:", err.message);
    });

    socket.on("close", () => {
      this.subSocket = null;
      if (this.started) {
        setTimeout(() => this.connectSubscriber(redisUrl), 3000);
      }
    });
  }
}

export const wsPubSub = new RedisWsPubSub();
