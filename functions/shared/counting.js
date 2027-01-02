// GENERATED from src/shared/counting.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
// Has a visitor count stopped? Read by the hourly health check (the shop's own count) and by the Visitors page (that
// count and Google's). A quiet day is normal in a small shop, so the silence is measured against how many visitors those
// days usually bring: only when about ten or more should have come, and none did, is the count called stopped.
Object.defineProperty(exports, "__esModule", { value: true });
exports.EXPECTED_BEFORE_ALARM = void 0;
exports.countingStopped = countingStopped;
/** How many visitors should have come during the silence before it counts as stopped. */
exports.EXPECTED_BEFORE_ALARM = 10;
const USUAL_DAYS = 28;
/** How long a silence is still called one: both callers have about two months of days. */
const LONGEST_SILENCE = 50;
const DAY = 86_400_000;
const keyMs = (key) => Date.parse(`${key}T12:00:00Z`);
const shift = (key, days) => new Date(keyMs(key) + days * DAY).toISOString().slice(0, 10);
/**
 * `visitsOn` gives the visitors counted on a day ("2027-01-02"); `today` isn't over, so it can only clear an alarm.
 * Answers the last day anyone was counted, or null while the count is fine (or too new or too quiet to say).
 */
function countingStopped(visitsOn, today) {
    if (visitsOn(today) > 0)
        return null;
    let silent = 0;
    while (silent < LONGEST_SILENCE && !(visitsOn(shift(today, -1 - silent)) > 0))
        silent += 1;
    if (silent === 0 || silent === LONGEST_SILENCE)
        return null;
    const lastDay = shift(today, -1 - silent);
    let usual = 0;
    for (let i = 0; i < USUAL_DAYS; i += 1)
        usual += visitsOn(shift(lastDay, -i)) || 0;
    const missing = (usual / USUAL_DAYS) * silent;
    return missing >= exports.EXPECTED_BEFORE_ALARM ? { lastDay, missing: Math.round(missing) } : null;
}
