// A made-up order for Studio's preview of the tracking page. It is never shown to shoppers and never read from the shop.
export const inStudioPreview = () => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("preview") === "true";

export const SAMPLE_CUSTOMER = { uid: "sample", email: "dana@example.com", displayName: "Dana Reyes", photoURL: null };

export function sampleTrackedOrder(books: any[]) {
  const shown = books.filter(book => book?.title && book.status !== "draft").slice(0, 2);
  const items = (shown.length ? shown : [{ id: "sample-1", title: "Your first book" }, { id: "sample-2", title: "Your second book" }])
    .map(book => ({ id: book.id, title: book.title, price: Number(book.price) || 40, quantity: 1, photoUrl: book.photos?.[0]?.url || "" }));
  const subtotal = items.reduce((sum, item) => sum + item.price, 0);
  return {
    id: "FRQZ-047691-K2XP", orderId: "FRQZ-047691-K2XP", items, subtotal, discount: 0, shipping: 17, tax: 0, total: subtotal + 17,
    createdAt: "2026-12-16T15:00:00Z", paidAt: "2026-12-16T15:00:00Z", shippedAt: "2026-12-18T15:00:00Z",
    status: "completed", fulfillmentStatus: "shipped", paymentStatus: "paid", shippingMethod: "Shipping", shippingEstimate: { days: "3-7" },
    trackingNumber: "7316 9040 2211 8845", trackingCarrier: "canada_post",
    customer: { name: "Dana Reyes", address: { street: "1586 Queen St W", city: "Toronto", state: "ON", zip: "M6R 1A6" } },
  };
}
