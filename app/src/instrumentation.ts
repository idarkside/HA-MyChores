export async function register() {
  // A separate file so the edge build never pulls in Node-only packages.
  if (process.env.NEXT_RUNTIME === "nodejs") await (await import("./instrumentation-node")).registerNode();
}
