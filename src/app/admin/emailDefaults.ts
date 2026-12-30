// The words each shop email starts with, and what each is called in Notifications. The Assistant reads the same ones
// (scripts/siteCatalog.ts), so what it calls "today's words" are the ones the email really sends.
import { type TemplateFields } from "./emailTemplateChecks";

export type NotificationSettings = {
  brand: {
    logoUrl: string;
    brandColor: string;
    emailTheme?: "light" | "dark";
    /** "classic" = today's look; "slip" = the Order slip look (checkout's slip, mailed). */
    emailStyle?: "classic" | "slip";
    resendApiKey?: string;
    resendApiKeyStored?: boolean;
  };
  order_confirmation: TemplateFields;
  order_pending_payment: TemplateFields;
  shipping_confirmation: TemplateFields;
  abandoned_cart: TemplateFields;
  order_cancelled: TemplateFields;
  order_refunded: TemplateFields;
  customer_welcome: TemplateFields;
  delivery_update: TemplateFields;
  contact_reply: TemplateFields;
  gift_card: TemplateFields;
  trade_approved: TemplateFields;
  trade_declined: TemplateFields;
  trade_order: TemplateFields;
  launch_joined: TemplateFields;
  launch_early: TemplateFields;
  launch_out: TemplateFields;
  launch_reminder: TemplateFields;
  /** Off unless switched on (server checks enabled === true); sent delayDays after shipping. */
  review_request: TemplateFields & { delayDays?: number };
  /** Older saved switch for the shop's new-order email; read only as shopAlerts.newOrder's fallback. */
  new_order_admin?: { enabled?: boolean };
  /** Emails to the shop itself; on unless switched off. */
  shopAlerts: { newOrder: boolean; shipped: boolean; dailyOrderDigest?: boolean; weeklySummary?: boolean };
};

export type TemplateKey = Exclude<keyof NotificationSettings, "brand" | "new_order_admin" | "shopAlerts">;

export const DEFAULT_SETTINGS: NotificationSettings = {
  brand: {
    logoUrl: "",
    brandColor: "#e8402a",
    emailTheme: "light",
    emailStyle: "classic",
    resendApiKey: ""
  },
  order_confirmation: {
    subject: "Order confirmed: {{order_id}}",
    body: "Hi {{customer_name}},\n\nThank you for your purchase! We've received your order and are preparing it for shipment. We will send you another email when it has shipped.",
    buttonText: "View your order",
    signoff: "Thanks,\nThe Lyricalmyrical Team",
    enabled: true
  },
  order_pending_payment: {
    subject: "Order received — payment needed: {{order_id}}",
    body: "Hi {{customer_name}},\n\nThank you for your order! It is reserved for you, but it is not paid yet. Please pay {{total_price}} by {{payment_method}} using the instructions below. We'll confirm by email as soon as your payment arrives and then prepare your order.",
    buttonText: "View your order",
    signoff: "Thanks,\nThe Lyricalmyrical Team",
    enabled: true
  },
  shipping_confirmation: {
    subject: "Your order is on the way!",
    body: "Hi {{customer_name}},\n\nGood news! Your order {{order_id}} has shipped with {{tracking_carrier}} and is on its way.\n\nTracking number: {{tracking_number}}\n\nUse the button below to follow your parcel on the carrier's website.",
    buttonText: "Track your shipment",
    signoff: "Best,\nThe Lyricalmyrical Team",
    enabled: true
  },
  abandoned_cart: {
    subject: "Did you forget something?",
    body: "Hi {{customer_name}},\n\nWe noticed you left some items in your cart. We've saved them for you, so you can easily complete your purchase whenever you're ready!",
    buttonText: "Resume purchase",
    signoff: "Thanks,\nThe Lyricalmyrical Team",
    enabled: true
  },
  order_cancelled: {
    subject: "Order cancelled: {{order_id}}",
    body: "Hi {{customer_name}},\n\nYour order has been cancelled and you will not be charged. If you have any questions, please contact us.",
    buttonText: "",
    signoff: "Best,\nThe Lyricalmyrical Team",
    enabled: true
  },
  order_refunded: {
    subject: "Order refunded: {{order_id}}",
    body: "Hi {{customer_name}},\n\nWe have successfully refunded {{total_price}} for your order. The funds should return to your original payment method in 5-10 business days.",
    buttonText: "",
    signoff: "Best,\nThe Lyricalmyrical Team",
    enabled: true
  },
  customer_welcome: {
    subject: "Welcome to Lyricalmyrical Books!",
    body: "Hi {{customer_name}},\n\nThank you for creating an account with Lyricalmyrical Books! You can now log in to view your orders, save shipping addresses, and download digital library books.",
    buttonText: "Go to your account",
    signoff: "Warmly,\nThe Lyricalmyrical Team",
    enabled: true
  },
  contact_reply: {
    subject: "We got your message",
    body: "Hi {{customer_name}},\n\nThanks for getting in touch with Lyricalmyrical Books! We've received your message and will reply as soon as we can.",
    buttonText: "",
    signoff: "Warmly,\nThe Lyricalmyrical Team",
    enabled: true
  },
  gift_card: {
    subject: "You've received a {{amount}} gift card",
    body: "Hi {{recipient_name}},\n\n{{sender_name}} sent you a {{amount}} gift card for Lyricalmyrical Books.\n\n{{message}}\n\nYour gift card code: {{code}}\n\nEnter this code at checkout to use it. Any balance left over stays on the card for next time. {{expires}}",
    buttonText: "Shop now",
    signoff: "Happy reading,\nThe Lyricalmyrical Team",
    enabled: true
  },
  // Bookshops (functions/trade.js), the same words as functions/index.js.
  trade_approved: {
    subject: "You can now order from Lyricalmyrical Books",
    body: "Hi {{customer_name}},\n\n{{shop_name}} can now order our books at {{discount}} off the full price. Orders are non-returnable.\n\nSign in with this email address, {{email}}. There is no password: use Google, or we email you a link.",
    buttonText: "Order books",
    signoff: "Warmly,\nThe Lyricalmyrical Team",
    enabled: true
  },
  trade_declined: {
    subject: "Your bookshop request",
    body: "Hi {{customer_name}},\n\nThank you for asking to stock our books at {{shop_name}}. We can't open a bookshop account for you at the moment, but you are welcome to order from our shop at any time.\n\nIf you think we have missed something, just reply to this email.",
    buttonText: "",
    signoff: "Best,\nThe Lyricalmyrical Team",
    enabled: true
  },
  trade_order: {
    subject: "We have your order: {{order_id}}",
    body: "Hi {{customer_name}},\n\nThank you for the order for {{shop_name}}. We will email you when it ships.\n\nYour invoice for {{total_price}} follows separately and is due {{due_date}}.",
    buttonText: "View your order",
    signoff: "Thanks,\nThe Lyricalmyrical Team",
    enabled: true
  },
  // Promote › Launches, the same words as functions/launches.js (emailDefaults.test.ts).
  launch_joined: {
    subject: "You're on the list for {{item_title}}",
    body: "{{items_table}}\n\n{{item_title}} comes out {{launch_date}}. We'll write to you when it does.",
    buttonText: "See the book",
    signoff: "Warmly,\nThe Lyricalmyrical Team",
    enabled: true
  },
  launch_early: {
    subject: "You can buy {{item_title}} first",
    body: "{{items_table}}\n\nHi {{customer_name}},\n\n{{item_title}} is yours to buy today, before it opens to everyone.",
    buttonText: "Buy it now",
    signoff: "Warmly,\nThe Lyricalmyrical Team",
    enabled: true
  },
  launch_out: {
    subject: "Out now: {{item_title}}",
    body: "{{items_table}}\n\nYou asked us to tell you about {{item_title}}. You can buy it now.",
    buttonText: "See the book",
    signoff: "Warmly,\nThe Lyricalmyrical Team",
    enabled: true
  },
  launch_reminder: {
    subject: "{{item_title}} is out",
    body: "{{items_table}}\n\nYou asked us about {{item_title}} before it came out. There are still copies if you'd like one.",
    buttonText: "See the book",
    signoff: "Warmly,\nThe Lyricalmyrical Team",
    enabled: true
  },
  delivery_update: {
    subject: "Delivery Update: Your order is {{status}}",
    body: "Hi {{customer_name}},\n\nYour package tracking status has been updated: {{status}}.\n\nCarrier: {{tracking_carrier}}\nTracking: {{tracking_number}}",
    buttonText: "Track shipment",
    signoff: "Best,\nThe Lyricalmyrical Team",
    enabled: true
  },
  // Mirrors functions/reviewRequests.js REVIEW_REQUEST_TEMPLATE.
  review_request: {
    subject: "How are you finding your book?",
    body: "Hi {{customer_name}},\n\nWe hope your books from order {{order_id}} arrived safely. If you have a moment, we'd love to hear what you think — a short review helps other readers find their next book. Each title below opens its page, where the review form is.",
    buttonText: "Write a review",
    signoff: "Thanks for reading,\nThe Lyricalmyrical Team",
    enabled: false,
    delayDays: 14
  },
  shopAlerts: { newOrder: true, shipped: true, dailyOrderDigest: true, weeklySummary: true }
};

// Every customer email the editor shows. A template added to DEFAULT_SETTINGS appears
// automatically (under its TAB_META group, else "Other").
export const TAB_META: Record<string, { label: string; group: string }> = {
  order_confirmation: { label: "Order Paid", group: "orders" },
  order_pending_payment: { label: "Awaiting Payment", group: "orders" },
  shipping_confirmation: { label: "Order Shipped", group: "orders" },
  delivery_update: { label: "Delivery", group: "orders" },
  order_cancelled: { label: "Order Cancelled", group: "orders" },
  order_refunded: { label: "Order Refunded", group: "orders" },
  review_request: { label: "Review request", group: "orders" },
  abandoned_cart: { label: "Abandoned Cart", group: "cart" },
  customer_welcome: { label: "Welcome", group: "account" },
  contact_reply: { label: "Message received", group: "contact" },
  gift_card: { label: "Gift card", group: "giftCards" },
  trade_approved: { label: "Bookshop approved", group: "bookshops" },
  trade_declined: { label: "Bookshop declined", group: "bookshops" },
  trade_order: { label: "Bookshop order on invoice", group: "bookshops" },
  launch_joined: { label: "On the list", group: "launches" },
  launch_early: { label: "Buy it first", group: "launches" },
  launch_out: { label: "Out now", group: "launches" },
  launch_reminder: { label: "Reminder", group: "launches" },
};
