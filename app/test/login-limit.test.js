const test = require("node:test");
const assert = require("node:assert/strict");
const limit = require("../src/server/login-limit");
const { passwordProblem } = require("../src/server/users");

const from = (ip, forwarded) => ({ headers: forwarded ? { "x-forwarded-for": forwarded } : {}, socket: { remoteAddress: ip } });
const quiet = fn => { const warn = console.warn; console.warn = () => {}; try { fn(); } finally { console.warn = warn; } };

test.beforeEach(() => limit.reset());

test("a username is locked after 5 wrong passwords, then frees up", () => {
  const req = from("10.0.0.1");
  const t0 = 1_000_000;
  quiet(() => { for (let i = 0; i < 4; i++) limit.recordFailure(req, "Sam", t0 + i); });
  assert.equal(limit.waitFor(req, "sam", t0 + 10), 0);
  quiet(() => limit.recordFailure(req, "sam", t0 + 5));
  assert.ok(limit.waitFor(from("10.0.0.2"), "SAM", t0 + 10) > 14 * 60 * 1000, "other addresses are locked out of that name too");
  assert.equal(limit.waitFor(req, "alex", t0 + 10), 0, "other children can still log in");
  assert.equal(limit.waitFor(req, "sam", t0 + limit.WINDOW_MS + 1), 0);
});

test("one address trying many names is slowed down", () => {
  const req = from("10.0.0.9");
  quiet(() => { for (let i = 0; i < limit.LIMITS.ip; i++) limit.recordFailure(req, `user${i}`, 1000 + i); });
  assert.ok(limit.waitFor(req, "someone-new", 2000) > 0);
  assert.equal(limit.waitFor(from("10.0.0.10"), "someone-new", 2000), 0);
});

test("behind a proxy the forwarded address counts", () => {
  assert.equal(limit.clientIp(from("172.30.32.1", "203.0.113.5, 172.30.32.1")), "203.0.113.5");
  assert.equal(limit.clientIp(from("172.30.32.1")), "172.30.32.1");
});

test("a right password clears that name's count", () => {
  const req = from("10.0.0.1");
  quiet(() => { for (let i = 0; i < 4; i++) limit.recordFailure(req, "sam", 1000 + i); });
  limit.recordSuccess(req, "sam");
  quiet(() => limit.recordFailure(req, "sam", 1010));
  assert.equal(limit.waitFor(req, "sam", 1020), 0);
});

test("parents need 8 characters, children 4", () => {
  assert.match(passwordProblem("abcdefg", true), /8 characters/);
  assert.equal(passwordProblem("abcdefgh", true), null);
  assert.equal(passwordProblem("abcd", false), null);
  assert.match(passwordProblem("abc", false), /4 characters/);
});
