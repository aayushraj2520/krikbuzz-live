import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { encodeRespCommand, parseRespFrames } from "@/server/redis/pubsub";

describe("Redis RESP2 Pub/Sub codec", () => {
  it("encodes commands as RESP2 multibulk arrays", () => {
    const encoded = encodeRespCommand(["PUBLISH", "krikbuzz:ws", "hello"]);
    assert.equal(
      encoded,
      "*3\r\n$7\r\nPUBLISH\r\n$11\r\nkrikbuzz:ws\r\n$5\r\nhello\r\n",
    );
  });

  it("parses complete frames and preserves incomplete trailing bytes", () => {
    const frame1 = encodeRespCommand([
      "message",
      "krikbuzz:ws:fanout",
      '{"seq":42}',
    ]);
    const partialFrame = "*3\r\n$7\r\nmessage\r\n$5\r\nhello";
    const chunk = Buffer.from(frame1 + partialFrame, "utf8");

    const { frames, remainder } = parseRespFrames(chunk);
    assert.equal(frames.length, 1);
    assert.deepEqual(frames[0], ["message", "krikbuzz:ws:fanout", '{"seq":42}']);
    assert.equal(remainder.toString("utf8"), partialFrame);
  });
});
