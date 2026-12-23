// Every way to change something in the admin has an answer to "can the Assistant do this?" (everyButton.map.mjs). A new
// button fails here until it is given one. `node scripts/everyButton.mjs` prints what is still to teach.
import { createRequire } from "node:module";
import { expect, it } from "vitest";
import { everyButton, problems } from "./everyButton.mjs";
import * as map from "./everyButton.map.mjs";

const { ACTION_NAMES } = createRequire(import.meta.url)("../functions/assistantActions.js");

it("knows what the Assistant does about every button", () => {
  const found = everyButton();
  expect(found.length).toBeGreaterThan(150);
  expect(problems(found, map, ACTION_NAMES)).toEqual({ missing: [], gone: [], twice: [], unable: [] });
});

it("notices a new button, one that is gone and an ability there isn't", () => {
  const small = { LOOKS: ["a › look"], UNUSED: [], BY: { "order.note": ["a › note"], "make.tea": [] }, OWN: {}, NOT_YET: { Rest: ["a › gone", "a › note"] } };
  expect(problems(["a › look", "a › note", "a › new"], small, ["order.note"])).toEqual({ missing: ["a › new"], gone: ["a › gone"], twice: ["a › note"], unable: ["make.tea"] });
});
