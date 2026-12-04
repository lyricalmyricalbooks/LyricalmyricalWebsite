import type { AppUpdate } from "../appUpdates";

export default {
  id: "connections-fewer-false-alarms",
  date: "2026-12-04",
  title: "Connections: fewer false alarms",
  summary: "The hourly check no longer warns about PayPal when a stranger sends junk to the shop's PayPal address, no longer calls email broken when the shop sends through Gmail only, and a job that failed once stops warning after a day. One slow provider can no longer hold up the whole check.",
  links: [{ label: "Open Connections", tab: "settings", settingsTab: "general" }],
} satisfies AppUpdate;
