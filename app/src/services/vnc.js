// A small VNC (RFB) client: log in, send keys, disconnect. Enough to type a
// Windows PIN on the lock screen through a VNC server running as a service.
// Speaks RFB 3.3, 3.7 and 3.8 with no login, VNC password login, and TightVNC's
// own security type, which TightVNC servers offer first.

const net = require("net");

// VNC logins use DES, which newer OpenSSL builds of Node no longer include.
const PC1 = [57, 49, 41, 33, 25, 17, 9, 1, 58, 50, 42, 34, 26, 18, 10, 2, 59, 51, 43, 35, 27, 19, 11, 3, 60, 52, 44, 36, 63, 55, 47, 39, 31, 23, 15, 7, 62, 54, 46, 38, 30, 22, 14, 6, 61, 53, 45, 37, 29, 21, 13, 5, 28, 20, 12, 4];
const PC2 = [14, 17, 11, 24, 1, 5, 3, 28, 15, 6, 21, 10, 23, 19, 12, 4, 26, 8, 16, 7, 27, 20, 13, 2, 41, 52, 31, 37, 47, 55, 30, 40, 51, 45, 33, 48, 44, 49, 39, 56, 34, 53, 46, 42, 50, 36, 29, 32];
const SHIFTS = [1, 1, 2, 2, 2, 2, 2, 2, 1, 2, 2, 2, 2, 2, 2, 1];
const IP = [58, 50, 42, 34, 26, 18, 10, 2, 60, 52, 44, 36, 28, 20, 12, 4, 62, 54, 46, 38, 30, 22, 14, 6, 64, 56, 48, 40, 32, 24, 16, 8, 57, 49, 41, 33, 25, 17, 9, 1, 59, 51, 43, 35, 27, 19, 11, 3, 61, 53, 45, 37, 29, 21, 13, 5, 63, 55, 47, 39, 31, 23, 15, 7];
const FP = [40, 8, 48, 16, 56, 24, 64, 32, 39, 7, 47, 15, 55, 23, 63, 31, 38, 6, 46, 14, 54, 22, 62, 30, 37, 5, 45, 13, 53, 21, 61, 29, 36, 4, 44, 12, 52, 20, 60, 28, 35, 3, 43, 11, 51, 19, 59, 27, 34, 2, 42, 10, 50, 18, 58, 26, 33, 1, 41, 9, 49, 17, 57, 25];
const E = [32, 1, 2, 3, 4, 5, 4, 5, 6, 7, 8, 9, 8, 9, 10, 11, 12, 13, 12, 13, 14, 15, 16, 17, 16, 17, 18, 19, 20, 21, 20, 21, 22, 23, 24, 25, 24, 25, 26, 27, 28, 29, 28, 29, 30, 31, 32, 1];
const P = [16, 7, 20, 21, 29, 12, 28, 17, 1, 15, 23, 26, 5, 18, 31, 10, 2, 8, 24, 14, 32, 27, 3, 9, 19, 13, 30, 6, 22, 11, 4, 25];
const SBOX = [
  [14, 4, 13, 1, 2, 15, 11, 8, 3, 10, 6, 12, 5, 9, 0, 7, 0, 15, 7, 4, 14, 2, 13, 1, 10, 6, 12, 11, 9, 5, 3, 8, 4, 1, 14, 8, 13, 6, 2, 11, 15, 12, 9, 7, 3, 10, 5, 0, 15, 12, 8, 2, 4, 9, 1, 7, 5, 11, 3, 14, 10, 0, 6, 13],
  [15, 1, 8, 14, 6, 11, 3, 4, 9, 7, 2, 13, 12, 0, 5, 10, 3, 13, 4, 7, 15, 2, 8, 14, 12, 0, 1, 10, 6, 9, 11, 5, 0, 14, 7, 11, 10, 4, 13, 1, 5, 8, 12, 6, 9, 3, 2, 15, 13, 8, 10, 1, 3, 15, 4, 2, 11, 6, 7, 12, 0, 5, 14, 9],
  [10, 0, 9, 14, 6, 3, 15, 5, 1, 13, 12, 7, 11, 4, 2, 8, 13, 7, 0, 9, 3, 4, 6, 10, 2, 8, 5, 14, 12, 11, 15, 1, 13, 6, 4, 9, 8, 15, 3, 0, 11, 1, 2, 12, 5, 10, 14, 7, 1, 10, 13, 0, 6, 9, 8, 7, 4, 15, 14, 3, 11, 5, 2, 12],
  [7, 13, 14, 3, 0, 6, 9, 10, 1, 2, 8, 5, 11, 12, 4, 15, 13, 8, 11, 5, 6, 15, 0, 3, 4, 7, 2, 12, 1, 10, 14, 9, 10, 6, 9, 0, 12, 11, 7, 13, 15, 1, 3, 14, 5, 2, 8, 4, 3, 15, 0, 6, 10, 1, 13, 8, 9, 4, 5, 11, 12, 7, 2, 14],
  [2, 12, 4, 1, 7, 10, 11, 6, 8, 5, 3, 15, 13, 0, 14, 9, 14, 11, 2, 12, 4, 7, 13, 1, 5, 0, 15, 10, 3, 9, 8, 6, 4, 2, 1, 11, 10, 13, 7, 8, 15, 9, 12, 5, 6, 3, 0, 14, 11, 8, 12, 7, 1, 14, 2, 13, 6, 15, 0, 9, 10, 4, 5, 3],
  [12, 1, 10, 15, 9, 2, 6, 8, 0, 13, 3, 4, 14, 7, 5, 11, 10, 15, 4, 2, 7, 12, 9, 5, 6, 1, 13, 14, 0, 11, 3, 8, 9, 14, 15, 5, 2, 8, 12, 3, 7, 0, 4, 10, 1, 13, 11, 6, 4, 3, 2, 12, 9, 5, 15, 10, 11, 14, 1, 7, 6, 0, 8, 13],
  [4, 11, 2, 14, 15, 0, 8, 13, 3, 12, 9, 7, 5, 10, 6, 1, 13, 0, 11, 7, 4, 9, 1, 10, 14, 3, 5, 12, 2, 15, 8, 6, 1, 4, 11, 13, 12, 3, 7, 14, 10, 15, 6, 8, 0, 5, 9, 2, 6, 11, 13, 8, 1, 4, 10, 7, 9, 5, 0, 15, 14, 2, 3, 12],
  [13, 2, 8, 4, 6, 15, 11, 1, 10, 9, 3, 14, 5, 0, 12, 7, 1, 15, 13, 8, 10, 3, 7, 4, 12, 5, 6, 11, 0, 14, 9, 2, 7, 11, 4, 1, 9, 12, 14, 2, 0, 6, 10, 13, 15, 3, 5, 8, 2, 1, 14, 7, 4, 10, 8, 13, 15, 12, 9, 0, 3, 5, 6, 11],
];

const toBits = buf => [...buf].flatMap(b => [7, 6, 5, 4, 3, 2, 1, 0].map(i => (b >> i) & 1));
const permute = (bits, table) => table.map(i => bits[i - 1]);
function fromBits(bits) {
  const out = Buffer.alloc(bits.length / 8);
  bits.forEach((v, i) => { if (v) out[i >> 3] |= 0x80 >> (i & 7); });
  return out;
}

function desEncrypt(key, block) {
  let cd = permute(toBits(key), PC1);
  let c = cd.slice(0, 28), d = cd.slice(28);
  const keys = SHIFTS.map(s => {
    c = c.slice(s).concat(c.slice(0, s));
    d = d.slice(s).concat(d.slice(0, s));
    return permute(c.concat(d), PC2);
  });
  const b = permute(toBits(block), IP);
  let l = b.slice(0, 32), r = b.slice(32);
  for (const k of keys) {
    const x = permute(r, E).map((v, i) => v ^ k[i]);
    const out = [];
    for (let s = 0; s < 8; s++) {
      const six = x.slice(s * 6, s * 6 + 6);
      const v = SBOX[s][((six[0] << 1) | six[5]) * 16 + ((six[1] << 3) | (six[2] << 2) | (six[3] << 1) | six[4])];
      out.push((v >> 3) & 1, (v >> 2) & 1, (v >> 1) & 1, v & 1);
    }
    const f = permute(out, P);
    [l, r] = [r, l.map((v, i) => v ^ f[i])];
  }
  return fromBits(permute(r.concat(l), FP));
}

// VNC uses the password's first 8 bytes as the DES key, each byte's bits reversed.
function vncResponse(password, challenge) {
  const key = Buffer.alloc(8);
  Buffer.from(String(password || ""), "latin1").copy(key, 0, 0, 8);
  for (let i = 0; i < 8; i++) {
    let b = key[i], r = 0;
    for (let j = 0; j < 8; j++) { r = (r << 1) | (b & 1); b >>= 1; }
    key[i] = r;
  }
  return Buffer.concat([desEncrypt(key, challenge.subarray(0, 8)), desEncrypt(key, challenge.subarray(8, 16))]);
}

const KEYS = {
  Return: 0xff0d, BackSpace: 0xff08, Escape: 0xff1b, Tab: 0xff09, Delete: 0xffff, space: 0x20,
  Shift_L: 0xffe1, Control_L: 0xffe3, Alt_L: 0xffe9, Super_L: 0xffeb,
};

const keysymFor = ch => {
  const code = ch.codePointAt(0);
  return code >= 0x20 && code <= 0x7e ? code : 0x01000000 | code;
};

class VncError extends Error {
  constructor(message, code) {
    super(message);
    this.name = "VncError";
    this.code = code;
  }
}

const u32 = n => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b; };
const sleep = ms => new Promise(r => setTimeout(r, ms));

// Reads exact byte counts off the socket.
function reader(socket) {
  let buf = Buffer.alloc(0), want = null, error = null;
  const pump = () => {
    if (want && buf.length >= want.n) {
      const out = buf.subarray(0, want.n);
      buf = buf.subarray(want.n);
      const w = want; want = null;
      w.resolve(out);
    }
  };
  const fail = e => {
    error ||= e;
    if (want) { const w = want; want = null; w.reject(error); }
  };
  socket.on("data", d => { buf = Buffer.concat([buf, d]); pump(); });
  socket.on("error", fail);
  socket.on("close", () => fail(new VncError("The PC closed the VNC connection.", "closed")));
  return n => new Promise((resolve, reject) => {
    if (buf.length >= n || !error) { want = { n, resolve, reject }; pump(); } else reject(error);
  });
}

function friendly(e, host, port) {
  if (e instanceof VncError) return e;
  if (e.code === "ECONNREFUSED") return new VncError(`Nothing answered on ${host}:${port}. Is the VNC server running?`, "refused");
  if (e.code === "ENOTFOUND" || e.code === "EAI_AGAIN") return new VncError(`Couldn't find ${host} on the network.`, "not_found");
  if (["EHOSTUNREACH", "ENETUNREACH", "ETIMEDOUT"].includes(e.code)) return new VncError(`Couldn't reach ${host}. Is the PC on?`, "unreachable");
  return new VncError(`VNC connection failed: ${e.message}`, "failed");
}

/**
 * Connect and log in. Resolves to a session with key helpers; always call close().
 * Rejects with a VncError whose message is fine to show a parent.
 */
async function connect({ host, port = 5900, password = "", timeoutMs = 8000 }) {
  const socket = net.createConnection({ host, port });
  socket.setNoDelay(true);
  const read = reader(socket);
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new VncError(`${host} didn't answer in time. Is the PC on?`, "timeout")), timeoutMs);
  });

  const handshake = async () => {
    await new Promise((resolve, reject) => { socket.once("connect", resolve); socket.once("error", reject); });
    const hello = (await read(12)).toString("latin1");
    const m = /^RFB (\d{3})\.(\d{3})\n$/.exec(hello);
    if (!m) throw new VncError(`${host}:${port} isn't a VNC server.`, "not_vnc");
    const minor = Number(m[1]) > 3 ? 8 : Number(m[2]);
    const version = minor >= 8 ? 8 : minor === 7 ? 7 : 3;
    socket.write(`RFB 003.00${version}\n`);

    const reason = async () => (await read((await read(4)).readUInt32BE(0))).toString("utf8");
    let type;
    if (version === 3) {
      type = (await read(4)).readUInt32BE(0);
      if (type === 0) throw new VncError(`The VNC server refused: ${await reason()}`, "refused_login");
    } else {
      const count = (await read(1))[0];
      if (count === 0) throw new VncError(`The VNC server refused: ${await reason()}`, "refused_login");
      const offered = [...(await read(count))];
      type = [2, 1, 16].find(t => offered.includes(t));
      if (!type) throw new VncError(`The VNC server wants a kind of login MyChores can't do (types ${offered.join(", ")}).`, "unsupported");
      socket.write(Buffer.from([type]));
    }

    if (type === 16) {
      // TightVNC: pick no tunnel, then VNC password or no login from its list.
      const tunnels = (await read(4)).readUInt32BE(0);
      if (tunnels) { await read(16 * tunnels); socket.write(u32(0)); }
      const count = (await read(4)).readUInt32BE(0);
      if (!count) type = 1;
      else {
        const caps = await read(16 * count);
        const codes = Array.from({ length: count }, (_, i) => caps.readUInt32BE(i * 16));
        type = [2, 1].find(c => codes.includes(c));
        if (!type) throw new VncError(`The VNC server wants a kind of login MyChores can't do (Tight ${codes.join(", ")}).`, "unsupported");
        socket.write(u32(type));
      }
    }

    if (type === 2) socket.write(vncResponse(password, await read(16)));
    else if (type !== 1) throw new VncError(`The VNC server wants a kind of login MyChores can't do (type ${type}).`, "unsupported");

    if (version === 8 || type === 2) {
      if ((await read(4)).readUInt32BE(0) !== 0) {
        const why = version === 8 ? await reason().catch(() => "") : "";
        throw new VncError(/too many/i.test(why) ? "The VNC server is blocking logins after too many tries. Wait a minute and try again." : "The VNC password was wrong.", "bad_password");
      }
    }

    socket.write(Buffer.from([1])); // share the desktop with anyone already connected
    const init = await read(24);
    const name = (await read(init.readUInt32BE(20))).toString("utf8");
    return name;
  };

  let name;
  try {
    name = await Promise.race([handshake(), timeout]);
  } catch (e) {
    socket.destroy();
    throw friendly(e, host, port);
  } finally {
    clearTimeout(timer);
  }
  // Anything the server sends from now on (screen updates) is ignored.
  socket.removeAllListeners("data");
  socket.on("data", () => {});
  socket.on("error", () => {});

  const send = buf => new Promise((resolve, reject) => socket.write(buf, e => (e ? reject(friendly(e, host, port)) : resolve())));
  const key = (sym, down) => send(Buffer.concat([Buffer.from([4, down ? 1 : 0, 0, 0]), u32(sym)]));
  const gap = 40;

  const session = {
    name,
    key,
    wait: sleep,
    async tap(sym) { await key(sym, true); await sleep(gap); await key(sym, false); await sleep(gap); },
    async type(text) { for (const ch of String(text)) await session.tap(keysymFor(ch)); },
    // Hold each key in order, then let go in reverse, like Ctrl+Alt+Del.
    async combo(syms) {
      for (const s of syms) { await key(s, true); await sleep(gap); }
      for (const s of [...syms].reverse()) { await key(s, false); await sleep(gap); }
    },
    close() { socket.end(); setTimeout(() => socket.destroy(), 500).unref?.(); },
  };
  return session;
}

module.exports = { connect, desEncrypt, vncResponse, keysymFor, KEYS, VncError };
