import { test, expect } from "vitest";
import { createRequire } from "node:module";
import { businessDaysSince, labelHandedOver, labelVoidable, labelRefundProblems, latePostage, REFUND_BUSINESS_DAYS, refundLate, refundMessage, refundWords, type LabelRefund } from "./labelRefunds";
import { buildAdminAlerts } from "./adminAlerts";
const require = createRequire(import.meta.url);
const server = require("../../../functions/labelVoid.js");

const ORDERS = [
  {}, { status: "cancelled" }, { status: "refunded", fulfillmentStatus: "refunded" }, { fulfillmentStatus: "shipped" },
  { fulfillmentStatus: "out_for_delivery" }, { fulfillmentStatus: "delivered" }, { fulfillmentStatus: "collected" },
  { status: "completed" }, { shippedAt: "2026-10-01" }, { fulfillmentStatus: "processing" },
];

test("the admin and the server agree on when a label is in use", () => {
  for (const o of ORDERS) expect(labelHandedOver(o)).toBe(server.labelHandedOver(o));
});

test("a cancelled order's unused label is voidable; a pending purchase or a sent parcel is not", () => {
  expect(labelVoidable({ labelUrl: "x", status: "cancelled" })).toBe(true);
  expect(labelVoidable({ labelUrl: "x", operations: { labelPurchasePending: true } })).toBe(false);
  expect(labelVoidable({ labelUrl: "x", fulfillmentStatus: "shipped" })).toBe(false);
  expect(labelVoidable({})).toBe(false);
});

const at = (day: string) => Date.parse(`${day}T12:00:00`);
const pending = (requested: string, more: Partial<LabelRefund> = {}): LabelRefund => ({ state: "pending", requestedAt: new Date(at(requested)).toISOString(), ...more });
const order = (id: string, ...labelRefunds: LabelRefund[]) => ({ id, orderId: id.toUpperCase(), operations: { labelRefunds } });

test("the admin and the server agree on how long a refund normally takes", () => {
  expect(REFUND_BUSINESS_DAYS).toBe(server.REFUND_BUSINESS_DAYS);
});

test("working days skip Saturdays and Sundays", () => {
  const since = (from: string, to: string) => businessDaysSince(new Date(at(from)).toISOString(), at(to));
  expect(since("2026-12-04", "2026-12-04")).toBe(0);  // Friday, the same day
  expect(since("2026-12-04", "2026-12-06")).toBe(0);  // … to Sunday
  expect(since("2026-12-04", "2026-12-07")).toBe(1);  // … to Monday
  expect(since("2026-12-05", "2026-12-08")).toBe(2);  // Saturday to Tuesday
  expect(since("2026-12-01", "2026-12-18")).toBe(13);
  expect(since("2026-12-01", "2026-12-21")).toBe(14);
  expect(businessDaysSince(undefined, at("2026-12-01"))).toBe(0);
  expect(businessDaysSince("not a date", at("2026-12-01"))).toBe(0);
  expect(since("2026-12-10", "2026-12-01")).toBe(0);  // a clock set wrong
  // Counting a day at a time gives the same answer, whichever weekday it starts on.
  for (let start = 1; start <= 7; start++) for (let days = 0; days < 40; days++) {
    let slow = 0;
    for (let i = 1; i <= days; i++) if (![0, 6].includes(new Date(2026, 11, start + i, 12).getDay())) slow++;
    expect(businessDaysSince(new Date(2026, 11, start, 12).toISOString(), new Date(2026, 11, start + days, 12).getTime())).toBe(slow);
  }
});

test("a refund turns late on its 14th working day, and only while Shippo hasn't answered", () => {
  expect(refundLate(pending("2026-12-01"), at("2026-12-18"))).toBe(false);
  expect(refundLate(pending("2026-12-01"), at("2026-12-21"))).toBe(true);
  expect(refundLate({ ...pending("2026-12-01"), state: "refunded" }, at("2027-01-21"))).toBe(false);
});

test("rejected and late refunds need the owner, each in its own alert", () => {
  const now = at("2026-12-01");
  const rejected: LabelRefund = { state: "rejected", settledAt: "2026-11-25T00:00:00Z" };
  const orders = [order("a", rejected), order("b", pending("2026-10-01")), order("c", pending("2026-11-28"), { state: "refunded" }), order("d", rejected, pending("2026-10-01"))];
  const problems = labelRefundProblems(orders, now);
  expect(problems.rejected.map(o => o.id)).toEqual(["a", "d"]);
  expect(problems.stale.map(o => o.id)).toEqual(["b", "d"]);
});

test("the reminder names the money when every late label's cost is known", () => {
  const now = at("2026-12-21");
  const owed = (amount: number, currency = "CAD") => pending("2026-12-01", { postage: { amount, currency } });
  const alertFor = (...orders: any[]) => buildAdminAlerts(orders, null, now).find(a => a.id === "label-refund-stale");
  expect(alertFor(order("a", pending("2026-12-02", { postage: { amount: 9, currency: "CAD" } })))).toBeUndefined();
  expect(alertFor(order("a", owed(18.4)))).toMatchObject({ tone: "warning", action: "order", orderIds: ["a"], title: "Shippo still owes you CA$18.40 for a voided label" });
  expect(alertFor(order("a", owed(18.4)), order("b", owed(0.1)), order("c", owed(0.2)))?.title).toBe("Shippo still owes you CA$18.70 for voided labels");
  expect(latePostage([order("a", owed(5)), order("b", owed(9, "USD"))], now)).toBe("CA$5.00 and US$9.00");
  expect(alertFor(order("a", owed(5)), order("b", pending("2026-12-01")))?.title).toBe("The postage for 2 voided labels hasn't come back");
  // Money still on time isn't counted as owed.
  expect(latePostage([order("a", owed(5), pending("2026-12-18", { postage: { amount: 40, currency: "CAD" } }))], now)).toBe("CA$5.00");
});

test("the words and the message to Shippo", () => {
  const now = at("2026-12-21");
  const late = pending("2026-12-01", { trackingNumber: "T1", carrier: "Canada Post", transactionId: "tx1", refundId: "rf1", postage: { amount: 18.4, currency: "CAD" } });
  expect(refundWords(late, now)).toEqual({ title: "CA$18.40 is late coming back", detail: expect.stringMatching(/December 1\./) });
  expect(refundWords(pending("2026-12-18"), now).title).toBe("Waiting for the postage");
  expect(refundWords({ state: "refunded", postage: { amount: 3, currency: "CAD" } }, now).title).toBe("CA$3.00 came back");
  const message = refundMessage(late, now);
  for (const part of ["December 1", "14 business days", "CA$18.40", "T1", "tx1", "rf1"]) expect(message).toContain(part);
  expect(refundMessage(pending("2026-12-01"), now)).not.toMatch(/undefined|null|Tracking/);
});
