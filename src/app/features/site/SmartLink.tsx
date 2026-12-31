import type { AnchorHTMLAttributes } from "react";
import { Link } from "react-router";

/** A link to a page of this website, or to anywhere else (another website opens in its own tab with `newTab`). */
export function SmartLink({ to, newTab, ...rest }: { to: string; newTab?: boolean } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href">) {
  return /^(https?:|mailto:|tel:)/i.test(to) ? <a href={to} {...(newTab && /^https?:/i.test(to) ? { target: "_blank", rel: "noopener noreferrer" } : {})} {...rest} /> : <Link to={to} {...rest} />;
}
