// UTC. Keep the six legacy shop slots so the scheduled time, not a delayed
// invocation's wall clock, selects the run. Never activate these in preview.
export const schedules = {
  "0 18 * * *": "analytics",
  "0 21 * * *": "weather",
  "10 1,15,17,19,21,23 * * *": "shop",
  "40 21 * * *": "blog",
};

export function cronPath(cron, scheduledTime) {
  if (!Object.hasOwn(schedules, cron)) throw new Error("Unknown schedule");
  const [minute, hours] = cron.split(" ");
  const time = new Date(scheduledTime);
  if (!Number.isSafeInteger(scheduledTime) || time.getUTCMinutes() !== Number(minute) ||
      !hours.split(",").map(Number).includes(time.getUTCHours())) {
    throw new Error("Unexpected scheduled time");
  }
  const job = schedules[cron];
  if (job !== "shop") return "/api/cron/" + job;
  const slot = [15, 17, 19, 21, 23, 1].indexOf(new Date(scheduledTime).getUTCHours());
  if (slot === -1) throw new Error("Unexpected shop slot");
  return "/api/cron/shop/" + (slot + 1);
}
