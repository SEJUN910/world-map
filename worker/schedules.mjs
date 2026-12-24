// UTC. Slot 1 starts at 00:10 KST. Keep the original six slot numbers.
const shopHours = [15, 17, 19, 21, 23, 1, 3, 5, 7, 9, 11, 13];
export const shopCron = "10 1,3,5,7,9,11,13,15,17,19,21,23 * * *";
export const schedules = {
  "0 18 * * *": "analytics",
  "0 21 * * *": "weather",
  [shopCron]: "shop",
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
  const slot = shopHours.indexOf(time.getUTCHours());
  if (slot === -1) throw new Error("Unexpected shop slot");
  return "/api/cron/shop/" + (slot + 1);
}

// An operator may catch up only a missed occurrence in the current UTC hour.
// The DB enforces the same hour, unique slot and call budget as a scheduled run.
export function currentShopSlot(now) {
  const slot = shopHours.indexOf(now.getUTCHours());
  return slot >= 0 && now.getUTCMinutes() >= 10 ? slot + 1 : null;
}
