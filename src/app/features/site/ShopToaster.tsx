import { Toaster } from "react-hot-toast";
import { useLocation } from "react-router";
import { useLiveDesign } from "./useSiteData";
import { toastPosition, toastStyle } from "./toastStyle";

/** The admin's notice: the same dark pill as its own save and undo notices (`.rp-toast`), which sit outside this Toaster. */
const ADMIN_STYLE = {
  maxWidth: 440, padding: "10px 18px", borderRadius: 24, background: "var(--cl-primary, #1f1e1b)", color: "var(--cl-on-primary, #fff)",
  font: "500 14px/1.4 Archivo, system-ui, sans-serif", boxShadow: "0 8px 30px rgba(0, 0, 0, 0.25)",
} as const;

/**
 * The one place pop-up messages are drawn. Shop pages follow Studio's Short notice messages controls (the
 * unsaved design while previewing); the admin uses its own dark pill.
 */
export function ShopToaster() {
  const design = useLiveDesign();
  const { pathname } = useLocation();
  const admin = pathname === "/admin" || pathname.startsWith("/admin/");
  const shop = admin ? {} : design;
  return <Toaster position={toastPosition(shop)} toastOptions={{ style: admin ? ADMIN_STYLE : toastStyle(shop) }} />;
}
