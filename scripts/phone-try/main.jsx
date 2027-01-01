// The practice copy of the admin's phone app: the real Dashboard on a made-up shop, in one page that keeps everything to
// itself. Published as a private page for the owner to try before anything goes live. See README.md.
import { practice } from "./guards.js";
import "../../src/styles/index.css";
import "./practice.css";
import { createRoot } from "react-dom/client";
import { Toaster } from "react-hot-toast";
import { LazyMotion } from "motion/react";
import { doc, setDoc } from "firebase/firestore";
import { CurrencyProvider } from "../../src/app/CurrencyContext";
import { ErrorBoundary } from "../../src/app/components/ErrorBoundary";
import { Dashboard } from "../../src/app/admin/Dashboard";
import { coming } from "./shop.js";

for (const { id, ...book } of coming) void setDoc(doc({}, "books", id), book);
try { if (!localStorage.getItem("adminThemeReso")) localStorage.setItem("adminThemeReso", matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"); } catch { /* light */ }

createRoot(document.getElementById("root")).render(
  <ErrorBoundary bare><LazyMotion features={() => import("../../src/app/lib/motionFeatures").then((m) => m.default)}><CurrencyProvider><Dashboard /><Toaster position="top-center" /></CurrencyProvider></LazyMotion></ErrorBoundary>,
);

const hello = document.getElementById("hello");
hello.querySelector("button").addEventListener("click", () => hello.remove());
window.practice = practice;
