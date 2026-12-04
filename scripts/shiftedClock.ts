// Vitest setup for `pnpm run test:year-ahead` (scripts/vitest.year-ahead.config.ts): every test runs with the clock
// moved ahead, to see now what a year of time passing does to the shop (reliability plan, round 6, December 2026).
//   CLOCK_SHIFT_DAYS=365 (default)  today's clock, that many days ahead
//   CLOCK_AT=2026-12-31T23:30:00-05:00  the clock starts at that moment (New Year's Eve evening in Toronto)
// Time still runs, so timeouts and timers behave as usual.
import vm from "node:vm";
import { syncBuiltinESMExports } from "node:module";

const RealDate = Date;
const target = process.env.CLOCK_AT ? RealDate.parse(process.env.CLOCK_AT) : NaN;
const offset = Number.isFinite(target)
  ? target - RealDate.now()
  : Number(process.env.CLOCK_SHIFT_DAYS ?? 365) * 86_400_000;

class ShiftedDate extends RealDate {
  constructor(...args: any[]) {
    if (args.length === 0) super(RealDate.now() + offset);
    else super(...(args as [any]));
  }
  static now() { return RealDate.now() + offset; }
}
(globalThis as any).Date = ShiftedDate;

// Server tests load functions/index.js into a fresh vm context, which brings its own (real) Date. Give those contexts
// the moved clock too, or the server code and the helpers it requires would disagree about the time.
const withClock = (ctx: any) => (ctx && typeof ctx === "object" && !("Date" in ctx) ? Object.assign(ctx, { Date: ShiftedDate }) : ctx);
const runInNewContext = vm.runInNewContext;
const createContext = vm.createContext;
(vm as any).runInNewContext = (code: string, ctx?: any, opts?: any) => runInNewContext(code, withClock(ctx ?? {}), opts);
(vm as any).createContext = (ctx?: any, opts?: any) => createContext(withClock(ctx ?? {}), opts);
syncBuiltinESMExports();
