// Fake VNC server for tests and local dev. Acts like a Windows lock screen:
// typing the PIN unlocks it, Windows+L or Ctrl+Alt+Del then Enter locks it.
// Run alone with: node scripts/mock-vnc.js (port 5900, password "dev", PIN 1234)

const net = require("net");
const crypto = require("crypto");
const { vncResponse } = require("../src/services/vnc");

const K = { Return: 0xff0d, BackSpace: 0xff08, Control_L: 0xffe3, Alt_L: 0xffe9, Delete: 0xffff, Super_L: 0xffeb };

// security: "vnc" (type 2), "tight" (TightVNC's type 16 wrapping a password), "none".
async function startMockVnc({ port = 0, host = "127.0.0.1", password = "dev", pin = "1234", security = "vnc", name = "KIDS-PC", locked = true, autoSubmit = true } = {}) {
  const state = { locked, typed: "", keys: [], logins: 0, failures: 0, sessions: 0 };
  const down = new Set();
  let secureScreen = false;

  function onKey(sym, isDown) {
    state.keys.push({ sym, down: isDown });
    if (!isDown) { down.delete(sym); return; }
    down.add(sym);
    if (sym === 0x6c && down.has(K.Super_L)) { state.locked = true; state.typed = ""; return; }
    if (sym === K.Delete && down.has(K.Control_L) && down.has(K.Alt_L)) { secureScreen = true; return; }
    if (secureScreen && sym === K.Return) { secureScreen = false; state.locked = true; state.typed = ""; return; }
    if (!state.locked) return;
    if (sym === K.BackSpace) state.typed = state.typed.slice(0, -1);
    else if (sym === K.Return) { if (state.typed === pin) state.locked = false; state.typed = ""; }
    else if (sym >= 0x30 && sym <= 0x7e) {
      state.typed += String.fromCharCode(sym);
      if (autoSubmit && state.typed === pin) { state.locked = false; state.typed = ""; }
    }
  }

  const server = net.createServer(socket => {
    state.sessions++;
    let buf = Buffer.alloc(0);
    let stage = "version";
    let challenge;
    const u32 = n => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b; };
    const take = n => { if (buf.length < n) return null; const out = buf.subarray(0, n); buf = buf.subarray(n); return out; };
    const sendChallenge = () => { challenge = crypto.randomBytes(16); socket.write(challenge); stage = "response"; };
    const loggedIn = () => { state.logins++; socket.write(u32(0)); stage = "clientinit"; };

    socket.on("error", () => {});
    socket.write("RFB 003.008\n");
    socket.on("data", d => {
      buf = Buffer.concat([buf, d]);
      for (;;) {
        if (stage === "version") {
          if (!take(12)) return;
          socket.write(Buffer.from(security === "tight" ? [2, 16, 2] : security === "none" ? [1, 1] : [1, 2]));
          stage = "type";
        } else if (stage === "type") {
          const t = take(1); if (!t) return;
          if (t[0] === 1 && security === "none") loggedIn();
          else if (t[0] === 2 && security !== "none") sendChallenge();
          else if (t[0] === 16 && security === "tight") {
            const cap = Buffer.alloc(16); cap.writeUInt32BE(2); cap.write("STDVVNCAUTH_", 4, "latin1");
            socket.write(Buffer.concat([u32(0), u32(1), cap]));
            stage = "tightauth";
          } else { socket.destroy(); return; }
        } else if (stage === "tightauth") {
          const c = take(4); if (!c) return;
          if (c.readUInt32BE(0) !== 2) { socket.destroy(); return; }
          sendChallenge();
        } else if (stage === "response") {
          const r = take(16); if (!r) return;
          if (r.equals(vncResponse(password, challenge))) loggedIn();
          else {
            state.failures++;
            const why = Buffer.from("Authentication failed");
            socket.end(Buffer.concat([u32(1), u32(why.length), why]));
            return;
          }
        } else if (stage === "clientinit") {
          if (!take(1)) return;
          const n = Buffer.from(name);
          const init = Buffer.alloc(24);
          init.writeUInt16BE(1920, 0); init.writeUInt16BE(1080, 2);
          init.writeUInt32BE(n.length, 20);
          socket.write(Buffer.concat([init, n]));
          stage = "normal";
        } else {
          if (!buf.length) return;
          const type = buf[0];
          if (type === 4) { const m = take(8); if (!m) return; onKey(m.readUInt32BE(4), m[1] === 1); }
          else if (type === 5) { if (!take(6)) return; }
          else if (type === 0) { if (!take(20)) return; }
          else if (type === 3) { if (!take(10)) return; }
          else if (type === 2) { if (buf.length < 4) return; const n = buf.readUInt16BE(2); if (!take(4 + 4 * n)) return; }
          else { socket.destroy(); return; }
        }
      }
    });
  });

  await new Promise(r => server.listen(port, host, r));
  return {
    host,
    port: server.address().port,
    state,
    // Printable keys pressed, in order (BackSpace and Enter in brackets).
    pressed: () => state.keys.filter(k => k.down).map(k => (k.sym === K.BackSpace ? "[BS]" : k.sym === K.Return ? "[Enter]" : k.sym >= 0x20 && k.sym <= 0x7e ? String.fromCharCode(k.sym) : `[${k.sym.toString(16)}]`)).join(""),
    reset() { state.keys.length = 0; state.typed = ""; },
    close: () => new Promise(r => server.close(r)),
  };
}

module.exports = { startMockVnc };

if (require.main === module) {
  const env = process.env;
  startMockVnc({
    port: Number(env.PORT) || 5900,
    host: env.HOST || "127.0.0.1",
    password: env.MOCK_VNC_PASSWORD ?? "dev",
    pin: env.MOCK_VNC_PIN || "1234",
    security: env.MOCK_VNC_SECURITY || "tight",
  }).then(vnc => {
    console.log(`Mock VNC (lock screen) on ${vnc.host}:${vnc.port}`);
    let last = vnc.state.locked;
    setInterval(() => {
      if (vnc.state.locked !== last) { last = vnc.state.locked; console.log(last ? "PC locked" : "PC unlocked"); }
    }, 200);
  });
}
