// Orders that wait on something else: money still to arrive, or a book that isn't out yet.
import { useMemo } from "react";
import { openTradeInvoice } from "../../../shared/tradeOrder";
import { deskOrders, deskQueue } from "../ordersDesk";
import { Big, Clear, List, PageTop, Screen, Waiting } from "./kit";
import { OrderRow } from "./OrdersScreen";
import { useOrders } from "./phoneData";
import { cad0, dayWords, many } from "./orderWork";
import { preorderShipDate } from "../fulfillment";

export function Waits({ arg }: { arg: string }) {
  const { orders, ready } = useOrders(), money = arg !== "ahead";
  const list = useMemo(() => (money ? orders.filter((o) => o.isTest !== true && deskQueue(o) === "Unpaid" && (o.paymentStatus === "pending" || openTradeInvoice(o))) : deskOrders(orders, "preorders")), [orders, money]);
  const owed = list.reduce((n, o) => n + (Number(o.total) || 0), 0);
  return (
    <Screen top={<PageTop />}>
      <Big title={money ? (list.length ? cad0(owed) : "All paid") : "Ordered ahead"} sub={money ? (list.length ? `${many(list.length, "order")} waiting for the money` : "") : list.length ? `${many(list.length, "order")} waiting for a book to come out` : ""} />
      {!ready ? <Waiting /> : list.length ? <List>{list.map((o) => <OrderRow key={o.id} o={o} when={money ? cad0(o.total) : preorderShipDate(o) ? `From ${dayWords(`${preorderShipDate(o)}T12:00:00`)}` : "No date yet"} />)}</List> : <Clear title="Nothing is waiting" />}
    </Screen>
  );
}
