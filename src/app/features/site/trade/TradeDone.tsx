// After ordering: what happens next, and every order the shop has placed. "Past orders" is the same page without a new one.
import { regionProps } from "../storefrontRegions";
import { cad, dayWords, type TradeAccount, type TradeOrderRow, type TradeReceipt } from "./tradePage";
import { ActionButton, booksWord, OrderList, PageTop, type Copy } from "./TradeParts";

export function TradeDone({ c, account, receipt, settled, onOrderBooks, onAgain }: {
  c: Copy; account: TradeAccount; receipt: TradeReceipt | null; settled: boolean; onOrderBooks: () => void; onAgain: (order: TradeOrderRow) => void;
}) {
  const total = receipt ? cad(receipt.total) : "";
  return (
    <>
      <PageTop title={c(receipt ? "tradeDoneTitle" : "tradePast")}
        note={receipt ? c("tradeDoneFor", { order: receipt.orderId, books: booksWord(c, receipt.copies), shop: account.shop || "" }) : account.shop} />
      <div className="tr-grid">
        <div {...regionProps("tradeDone")}>
          {receipt && <section className="tr-sec" role="status">
            <div className="tr-sec-head"><h2 className="tr-h2">{c("tradeNext")}</h2></div>
            <p style={{ fontSize: 17 }}>{receipt.pay === "invoice" ? c("tradeNextInvoice", { total, date: dayWords(receipt.dueAt) }) : c(settled ? "tradeNextCard" : "tradeNextCardWaiting", { total })}</p>
            <p className="tr-muted" style={{ marginTop: 8 }}>{c(receipt.delivery === "pickup" ? "tradeNextPickup" : receipt.delivery ? "tradeNextDropoff" : "tradeNextShip")}</p>
          </section>}
          <section className="tr-sec">
            <div className="tr-sec-head"><h2 className="tr-h2">{c("tradeOrders")}</h2></div>
            <OrderList c={c} orders={account.orders || []} books={account.books || []} onAgain={onAgain} />
          </section>
        </div>
        <aside className="tr-box tr-side">
          <h2 className="tr-h2">{c("tradeMoreTitle")}</h2>
          <p className="tr-muted" style={{ margin: "10px 0 0" }}>{c("tradeMoreText")}</p>
          <ActionButton onClick={onOrderBooks}>{c("tradeMoreButton")}</ActionButton>
        </aside>
      </div>
    </>
  );
}
