const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const vnc = require("../src/services/vnc");
const { startMockVnc } = require("../scripts/mock-vnc");

test("DES matches the standard test vector", () => {
  const out = vnc.desEncrypt(Buffer.from("133457799BBCDFF1", "hex"), Buffer.from("0123456789ABCDEF", "hex"));
  assert.equal(out.toString("hex"), "85e813540f0ab405");
});

test("passwords longer than 8 characters only use the first 8, like every VNC server", () => {
  const ch = crypto.randomBytes(16);
  assert.deepEqual(vnc.vncResponse("abcdefgh-extra", ch), vnc.vncResponse("abcdefgh", ch));
});

for (const security of ["vnc", "tight", "none"]) {
  test(`logs in with ${security} security and reads the desktop name`, async () => {
    const server = await startMockVnc({ security, password: "pw" });
    try {
      const s = await vnc.connect({ host: server.host, port: server.port, password: "pw" });
      assert.equal(s.name, "KIDS-PC");
      s.close();
      assert.equal(server.state.logins, 1);
    } finally { await server.close(); }
  });
}

test("a wrong password says so", async () => {
  const server = await startMockVnc({ password: "right" });
  try {
    await assert.rejects(vnc.connect({ host: server.host, port: server.port, password: "wrong" }), { name: "VncError", code: "bad_password" });
  } finally { await server.close(); }
});

test("nothing listening gives a plain message", async () => {
  const server = await startMockVnc();
  const port = server.port;
  await server.close();
  await assert.rejects(vnc.connect({ host: "127.0.0.1", port }), { code: "refused", message: /Is the VNC server running/ });
});

test("typing and key combos reach the server", async () => {
  const server = await startMockVnc({ pin: "2468" });
  try {
    const s = await vnc.connect({ host: server.host, port: server.port, password: "dev" });
    await s.type("2468");
    await s.wait(100);
    assert.equal(server.state.locked, false);
    await s.combo([vnc.KEYS.Super_L, "l".charCodeAt(0)]);
    await s.wait(100);
    s.close();
    assert.equal(server.state.locked, true);
  } finally { await server.close(); }
});
