import type { AppUpdate } from "../appUpdates";

export default {
  id: "assistant-inventory-requests",
  date: "2026-12-22",
  title: "The Assistant can ask the inventory app, and draft replies",
  summary: "Tell the website's Assistant that copies arrived, that a price should change in both apps, or that a fair needs packing, and it prepares a request for the inventory app. Once you send it, it waits in that app's Approvals for your yes there, and the website shows what became of it. The inventory app's Assistant can leave requests for the website the same way. Neither one can change the other app. With a customer's message open, the side chat can also draft a reply and put it in the reply box for you to check and send; it never sends one itself. It all stays off until you switch the Assistant on.",
  links: [{ label: "Open the Assistant", tab: "assistant" }, { label: "Open Messages", tab: "messages" }],
} satisfies AppUpdate;
