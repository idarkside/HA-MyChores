export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const { applyLogLevel } = await import("./server/log");
  applyLogLevel();

  const { setTimeZone } = await import("./server/time");
  if (process.env.TZ) setTimeZone(process.env.TZ);

  if (process.env.MYCHORES_DISABLE_JOBS === "1") return;

  // Before the jobs start, so the first chore generation uses the right day.
  const { startTimeZoneSync } = await import("./server/timezone");
  await Promise.race([startTimeZoneSync(), new Promise(r => setTimeout(r, 5000))]);

  const { load } = await import("./server/secrets");
  load();

  const { startJobs } = await import("./server/jobs");
  startJobs().catch((e: unknown) => console.error("Could not start background jobs:", e));
}
