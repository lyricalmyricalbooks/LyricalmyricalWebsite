// What a named button does: the same admin call as that screen's own button, so every check of the server and of
// firestore.rules stands between the press and the shop. `act` and `args` come from the server, which has just worked the
// thing out again and claimed it (functions/assistantPress.js); nothing here decides anything. Each `act` there has its line
// here (presses.test.ts).
import { plainError } from "../plainError";
import { UPKEEP } from "./pressesUpkeep";

/** `sure` false = nobody knows whether it happened (the connection dropped). */
export type PressResult = { ok: true; /** Shown once, on this screen only. */ text?: string; link?: { label: string; href: string } };
export type PressEnd = PressResult | { ok: false; sure: boolean; problem: string };
type Args = Record<string, any>;
export type PressLine = (args: Args, /** Picked on the card, for a button that takes one. */ file?: File) => Promise<Omit<PressResult, "ok"> | void>;

const api = async () => (await import("../api")).adminApi;
const email = async (body: Args) => (await import("../notificationApi")).emailFunction(body);
const dollars = (minor: unknown) => `CA$${((Number(minor) || 0) / 100).toFixed(2)}`;

export const PRESSES: Record<string, PressLine> = {
  ...UPKEEP,
  refund: async ({ orderId, ...options }) => { await (await api()).refundOrder(orderId, options); },
  markPaid: async ({ orderId }) => { await (await api()).markOrderPaid(orderId); },
  trade: async ({ step, body }) => {
    const { emailed } = await (await api()).tradeAdmin(step, body);
    if (emailed === false) return { text: "It is done, but the email to them didn't go out. Write to them yourself.", link: { label: "Open Bookshops", href: "#bookshops" } };
  },
  cancelOrder: async ({ orderId }) => { await (await api()).cancelUnpaidOrder(orderId); },
  orderStep: async ({ orderId, step, details }) => { await (await api()).fulfillmentAction(orderId, step, details); },
  returnStep: async ({ orderId, step, details, words }) => { await (await api()).manageReturn(orderId, step, { ...details, ...(words ? { instructions: words } : {}) }); },
  restock: async ({ orderId }) => { await (await api()).restockRefundedOrder(orderId); },
  settlePayment: async ({ orderId }) => { await (await api()).resolvePaymentMismatch(orderId); },
  deleteOrder: async ({ orderId }) => {
    const { deleted, refused } = await (await api()).deleteOrders([orderId]);
    if (!deleted) throw new Error(refused[0]?.reason ? `It can't be deleted: ${refused[0].reason}.` : "The order couldn't be deleted.");
  },
  buyLabel: async ({ orderId, shipmentId, rateId }) => {
    await (await api()).buyCanadaPostLabel(orderId, shipmentId, rateId);
    return { text: "The label is bought. Print it on the order.", link: { label: "Open Orders", href: "#orders" } };
  },
  voidLabel: async ({ orderId }) => { await (await api()).voidLabel(orderId); },
  checkPayment: async ({ orderId }) => {
    const admin = await api(), report: any = await admin.recheckStripePayment(orderId), order = await admin.getOrderById(orderId);
    return { text: order?.paymentStatus === "paid" ? "Stripe has the money, and the order is marked paid." : order?.paymentStatus === "refunded" ? "Stripe says this payment was sent back." : order?.paymentMismatch ? "Stripe's amount doesn't match this order. Look at it in Stripe before you send anything." : report?.awaitingWebhook ? "Stripe has the money, but its message to the shop hasn't come yet. Wait for it before you send anything." : "Stripe hasn't received this payment." };
  },
  requestHandled: async ({ orderId }) => {
    const admin = await api(), order = await admin.getOrderById(orderId);
    if (order?.customerRequest?.status !== "open") throw new Error("That request was already closed.");
    await admin.updateOrder(orderId, { customerRequest: { ...order.customerRequest, status: "handled", handledAt: new Date().toISOString() } });
  },
  resetDownloads: async ({ orderId }) => { await (await api()).updateOrder(orderId, { downloadCounts: {} }); },
  clearLabelLock: async ({ orderId }) => { await (await api()).clearLabelPurchaseLock(orderId); },
  answerMessage: async ({ messageId, words }) => { await email({ action: "replyToMessage", messageId, body: words }); },
  deleteMessage: async ({ messageId }) => {
    const [{ deleteDoc, doc }, { db }] = await Promise.all([import("firebase/firestore"), import("../../../lib/firebase")]);
    await deleteDoc(doc(db, "contactMessages", messageId));
  },
  markMessage: async ({ messageId, status }) => {
    const [{ doc, updateDoc }, { db }] = await Promise.all([import("firebase/firestore"), import("../../../lib/firebase")]);
    await updateDoc(doc(db, "contactMessages", messageId), { status });
  },
  giftCard: async ({ op, payload, mark }) => {
    const result = await (await api()).giftCardAdmin(op, mark ? { ...payload, note: mark } : payload);
    if (op !== "issue") return;
    const code = result.code || "";
    if (result.emailError) return { text: `The card for ${dollars(payload.amountMinor)} is made, but its email didn't go out. Its code is ${code}. Pass it on yourself, or send it again from Gift cards.` };
    return payload.sendEmail ? undefined : { text: `Its code is ${code}. Copy it now, and find it again in Gift cards.` };
  },
  book: async ({ bookId, do: what }) => {
    const admin = await api();
    if (what === "delete") { await admin.deleteBook(bookId); return; }
    const loaded = await admin.getBook(bookId);
    if (!loaded) throw new Error("The book isn't there any more.");
    await admin.updateBook(bookId, { title: loaded.title, ...(what === "release" ? { comingSoon: false } : { status: what === "publish" ? "published" : "draft" }) }, loaded);
  },
  page: async ({ pageId, title, do: what }) => {
    const admin = await api();
    if (what === "delete") await admin.deletePage(pageId);
    else await admin.updatePage(pageId, { title, status: what === "publish" ? "published" : "draft" });
  },
  design: async ({ rev }) => {
    const admin = await api(), store = await import("../themeStore");
    const workspace = await store.openWorkspace(await admin.getSettings());
    if (workspace.rev !== rev) throw new Error("The design changed in Studio since this was prepared, so nothing was published. Ask again.");
    await store.publishDesign(workspace, workspace.draft, rev);
    // The design is live; its history copy is only for going back, as in Studio.
    try { await admin.saveThemeVersion("published", `Published ${new Date().toLocaleString()}`, workspace.draft); }
    catch (err) { console.warn("[assistant] version not kept", err); return { text: "The design is live, but its copy for Version history couldn't be saved." }; }
  },
  code: async ({ codeId }) => { await (await api()).deleteDiscount(codeId); },
  photo: async ({ mediaId, paths }) => { const { mediaApi } = await import("../mediaApi"); await mediaApi.remove({ id: mediaId } as any, paths); },
  shippingProfile: async ({ profileId }) => { await (await api()).deleteShippingProfile(profileId); },
  personData: async ({ email: address, erase, requestId, reviewAction }) => {
    const admin = await api();
    if (erase) { await admin.privacyAction("privacyErase", address, requestId, { reviewAction }); return; }
    const data = await admin.privacyAction("privacyExport", address, requestId);
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `personal-data-${address.replace(/[^a-z0-9]+/gi, "-")}.json` });
    a.click();
    URL.revokeObjectURL(url);
    return { text: "The file is in your downloads. Send it to them from your email." };
  },
  emails: async ({ stop, ids }) => {
    let done = 0, last = "";
    for (const id of ids) {
      try { const sent = await email({ action: stop ? "cancelEmail" : "retryEmail", id }); if (stop || sent.status === "sent") done += 1; else last = sent.error || ""; } catch (err) { last = plainError(err, ""); }
    }
    if (!done) throw new Error(last || (stop ? "None could be stopped." : "None went out. Look at Settings, Emails."));
    return done === ids.length ? undefined : { text: `${done} of ${ids.length} ${stop ? "were stopped" : "went out"}. The rest still wait.` };
  },
};

/** Did it surely not happen? A dropped connection leaves that open, and so does any trouble while making a gift card. */
const LOST = /failed to fetch|network|load failed|timed? ?out|offline|unavailable|answered 5\d\d/i;

export async function doPress(act: string, args: Args, file?: File): Promise<PressEnd> {
  const run = Object.hasOwn(PRESSES, act) ? PRESSES[act] : null;
  if (!run) return { ok: false, sure: true, problem: "This page is out of date. Reload it and press again." };
  try { return { ok: true, ...(await run(args, file)) }; }
  catch (err: any) {
    console.warn("[assistant] press", act, err);
    const sure = !(err instanceof TypeError || LOST.test(String(err?.message)) || args.mark);
    return { ok: false, sure, problem: sure ? plainError(err, "That couldn't be done") : "" };
  }
}

export type PostagePrice = { id: string; shipmentId: string; name: string; when: string; price: string };
/** What posting this order would cost, cheapest first. Costs nothing and buys nothing. */
export async function postagePrices(orderId: string): Promise<PostagePrice[]> {
  const { shipmentId, rates = [] } = await (await api()).getCanadaPostLabelRates(orderId);
  return [...rates].sort((a: any, b: any) => Number(a.amount) - Number(b.amount)).map((r: any) => ({
    id: String(r.id), shipmentId, name: String(r.soldService || r.name || r.carrier || "Postage"),
    when: r.estimatedDays ? `About ${r.estimatedDays} ${Number(r.estimatedDays) === 1 ? "day" : "days"}` : String(r.durationTerms || ""),
    price: `${r.currency === "USD" ? "US$" : "CA$"}${Number(r.amount).toFixed(2)}`,
  }));
}
