import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { Request, Response } from "express";
import {
  requireAdmin,
  requireAuth,
  signToken,
  type AuthUser,
} from "@/server/middleware/auth";

function createMockRes() {
  let statusCode = 200;
  let jsonBody: unknown = null;
  const res = {
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(body: unknown) {
      jsonBody = body;
      return this;
    },
  } as unknown as Response;

  return {
    res,
    getStatus: () => statusCode,
    getBody: () => jsonBody,
  };
}

describe("auth middleware and RBAC", () => {
  const fanUser: AuthUser = {
    id: "user-1",
    email: "fan@krikbuzz.live",
    name: "Demo Fan",
    role: "fan",
  };
  const adminUser: AuthUser = {
    id: "user-2",
    email: "admin@krikbuzz.live",
    name: "Admin User",
    role: "admin",
  };

  it("rejects missing or invalid Bearer tokens with 401", () => {
    const mock = createMockRes();
    let nextCalled = false;

    requireAuth({ headers: {} } as Request, mock.res, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, false);
    assert.equal(mock.getStatus(), 401);

    const badMock = createMockRes();
    requireAuth(
      { headers: { authorization: "Bearer invalid.token.here" } } as Request,
      badMock.res,
      () => {
        nextCalled = true;
      },
    );
    assert.equal(nextCalled, false);
    assert.equal(badMock.getStatus(), 401);
  });

  it("authenticates valid signed JWT and attaches user", () => {
    const token = signToken(fanUser);
    const req = { headers: { authorization: `Bearer ${token}` } } as Request;
    const mock = createMockRes();
    let nextCalled = false;

    requireAuth(req, mock.res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, true);
    assert.equal(req.user?.email, fanUser.email);
    assert.equal(req.user?.role, "fan");
  });

  it("enforces admin role on requireAdmin (403 for fan, pass for admin)", () => {
    const fanMock = createMockRes();
    let nextCalled = false;
    requireAdmin({ user: fanUser } as Request, fanMock.res, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, false);
    assert.equal(fanMock.getStatus(), 403);

    const adminMock = createMockRes();
    requireAdmin({ user: adminUser } as Request, adminMock.res, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, true);
  });
});
