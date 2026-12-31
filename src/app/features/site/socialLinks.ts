import { Music2, type LucideIcon } from "lucide-react";
import { DEFAULT_SOCIAL } from "./constants";
import { Facebook, Instagram, Twitter } from "./socialIcons";

export type SocialLink = { key: string; name: string; Icon: LucideIcon; url: string };
const NETWORKS: Omit<SocialLink, "url">[] = [
  { key: "instagram", name: "Instagram", Icon: Instagram },
  { key: "facebook", name: "Facebook", Icon: Facebook },
  { key: "twitter", name: "X", Icon: Twitter },
  { key: "tiktok", name: "TikTok", Icon: Music2 },
];

/** The shop's accounts with a full address, as Theme settings › Footer & social links has them (never set = Instagram). */
export function socialLinks(design: any): SocialLink[] {
  const saved = design?.social ?? DEFAULT_SOCIAL;
  return NETWORKS.map((n) => ({ ...n, url: String(saved?.[n.key] || "").trim() })).filter((n) => /^https?:\/\//i.test(n.url));
}
