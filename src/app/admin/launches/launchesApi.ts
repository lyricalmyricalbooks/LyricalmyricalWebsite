// What Promote › Launches reads and asks for. Everything is worked out and saved by the shop's server (functions/launches.js):
// who is waiting, who can buy first, and every email. The page never writes to the shop itself.
import { auth } from "../../../lib/firebase";
import { functionFetch } from "../../lib/functionsBase";
import { adminApi } from "../api";

export type EarlyWho = "best" | "list" | "first" | "picked";
/** The sentence as the owner filled it in. */
export type EarlyChoice = { on: boolean; who: EarlyWho; first: number; picked: string[]; keep: number; max: number };
/** Who a choice lets in: how many we may write to, how many we may not, and a few of them. */
export type Reach = { mailed: number; others: number; names: string[] };
/** `copies` is null when the shop doesn't count this book. `sent` and `left`: the emails with a link. `onList`: the early buyers who were on the list too. */
export type EarlyState = EarlyChoice & { open: boolean; openedAt: string; copies: number | null; reach: Reach; sent: number; left: number; bought: { people: number; onList: number; copies: number } };

export type LaunchRow = { id: string; title: string; author: string; slug: string; photo: string };
export type ComingLaunch = LaunchRow & { date: string; waiting: number; draft: boolean; open: boolean; early: { who: EarlyWho; people: number } | null };
export type PastLaunch = LaunchRow & { launchedAt: string; waited: number; firstDay: number };
export type JoinWeek = { from: string; n: number };
export type LaunchList = { upcoming: ComingLaunch[]; past: PastLaunch[]; weeks: JoinWeek[] };
export type LaunchPerson = { email: string; name: string; joinedAt: string; /** Can buy it before everyone else. */ first: boolean };
type Buyers = { people: number; money: number };
/** How a launch went by the end of its first day, and who is still waiting now. */
export type LaunchResults = {
  over: boolean; money: number; copies: number; orders: number; left: number | null; hours: number[]; waiting: number;
  early: (Buyers & { who: EarlyWho; first: number; of: number }) | null; list: Buyers & { of: number }; others: Buyers;
};
export type OneLaunch = LaunchRow & {
  upcoming: boolean; draft: boolean; date: string; launchedAt: string; weeks: JoinWeek[]; people: LaunchPerson[];
  /** Only while it is still coming. */ early: EarlyState | null;
  /** Only once it is on sale. */ results: LaunchResults | null; reminder: { askedAt: string; expected: number; left?: number } | null; noReminder?: string;
};

async function ask(op: string, body: Record<string, unknown> = {}): Promise<any> {
  const idToken = await auth.currentUser?.getIdToken();
  const response = await functionFetch("createStripeCheckoutSession", {
    method: "POST", headers: { "Content-Type": "application/json", ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}) }, body: JSON.stringify({ action: "launches", op, ...body }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "The shop didn't answer. Try again in a moment.");
  return data;
}
const press = async (op: string, body: Record<string, unknown>, log: string) => {
  await ask(op, body);
  await adminApi.recordAuditLog("catalog", log).catch(() => {});
};

// One object, so the picture scripts and tests can swap in made-up answers.
export const launchesApi = {
  list: (): Promise<LaunchList> => ask("list"),
  one: (id: string): Promise<OneLaunch> => ask("one", { id }),
  find: async (id: string, q: string): Promise<{ email: string; name: string }[]> => (await ask("find", { id, q })).people || [],
  /** Marks the book as coming, or moves its date. `date` is a day ("2027-01-29") or "". */
  start: (id: string, title: string, date: string, planned: boolean) => press("start", { id, date }, `${planned ? "Planned a launch" : "Changed the launch date"}: ${title}${date ? ` (${date})` : ""}`),
  plan: (id: string, choice: EarlyChoice) => ask("plan", { id, ...choice }),
  close: (id: string, title: string, choice: EarlyChoice) => press("plan", { id, ...choice, on: false }, `Closed early buying: ${title}`),
  open: (id: string, title: string) => press("open", { id }, `Opened early buying: ${title}`),
  release: (id: string, title: string, preorder: boolean) => press("release", { id, preorder }, `${preorder ? "Opened pre-orders" : "Put on sale"}: ${title}`),
  remind: (id: string, title: string) => press("remind", { id }, `Sent the launch reminder: ${title}`),
};
