import { expect, it } from "vitest";
import { darkInk } from "./headerOnPhoto";

it("writes in dark over a photo also where the shop's own words are light", () => {
  expect([darkInk("#ffffff"), darkInk("#f5e9d0")]).toEqual(["#000000", "#000000"]);
  expect([darkInk("#111111"), darkInk("#5b1a1a")]).toEqual(["#111111", "#5b1a1a"]);
});
