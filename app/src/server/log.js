// HA log level names. Levels below the chosen one are silenced.

const LEVELS = ["trace", "debug", "info", "notice", "warning", "error", "fatal"];

function applyLogLevel(level = process.env.LOG_LEVEL) {
  const name = String(level || "info").toLowerCase();
  const at = LEVELS.indexOf(name === "warn" ? "warning" : name);
  if (at < 0) return "info";
  const quiet = () => {};
  if (at > LEVELS.indexOf("debug")) console.debug = quiet;
  if (at > LEVELS.indexOf("notice")) { console.log = quiet; console.info = quiet; }
  if (at > LEVELS.indexOf("warning")) console.warn = quiet;
  return LEVELS[at];
}

module.exports = { applyLogLevel, LEVELS };
