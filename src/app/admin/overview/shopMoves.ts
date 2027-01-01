// Moves between the shop's own pages, whichever of its addresses the visit was on.
import { pageMoves, type MovesResult } from "./overviewNavigation";
import { OWN_HOSTS } from "./overviewVisitorEvents";

export function shopMoves(report: Parameters<typeof pageMoves>[0], books: Parameters<typeof pageMoves>[1]): MovesResult | null {
  return pageMoves(report, books, [...OWN_HOSTS, typeof window === "undefined" ? "" : window.location.hostname]);
}
