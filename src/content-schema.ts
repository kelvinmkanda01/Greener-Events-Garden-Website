import { z } from "zod";
import { config } from "./config.js";

const shortText = z.string().trim().max(500);
const longText = z.string().trim().max(10_000);
const imageUrl = z.string().trim().max(2_048).refine((value) => {
  if (value === "") return true;
  try {
    const candidate = new URL(value);
    const base = config.R2_PUBLIC_BASE_URL ? new URL(config.R2_PUBLIC_BASE_URL) : null;
    return Boolean(
      base &&
      candidate.protocol === "https:" &&
      candidate.origin === base.origin &&
      candidate.pathname.startsWith(`${base.pathname.replace(/\/$/, "")}/site-media/`)
    );
  } catch {
    return false;
  }
}, "Images must use the configured Cloudflare media storage URL.");

const internalOrExternalLink = z.string().trim().max(2_048).refine((value) => {
  if (value === "" || value.startsWith("/") || value.startsWith("mailto:") || value.startsWith("tel:")) return true;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}, "Links must be relative paths or HTTPS URLs.");

const itemSchema = z.object({
  id: z.string().uuid(),
  title: shortText,
  description: longText,
  imageUrl,
  altText: shortText
}).strict();

export const siteContentSchema = z.object({
  siteName: z.string().trim().min(1).max(100),
  tagline: shortText,
  navigation: z.array(z.object({
    label: z.string().trim().min(1).max(60),
    href: internalOrExternalLink
  }).strict()).max(12),
  hero: z.object({
    eyebrow: shortText,
    heading: z.string().trim().min(1).max(180),
    description: longText,
    primaryActionLabel: shortText,
    primaryActionHref: internalOrExternalLink,
    backgroundImageUrl: imageUrl
  }).strict(),
  about: z.object({
    eyebrow: shortText,
    heading: z.string().trim().min(1).max(180),
    body: longText,
    imageUrl,
    imageAltText: shortText
  }).strict(),
  events: z.object({
    heading: shortText,
    description: longText,
    items: z.array(itemSchema).max(30)
  }).strict(),
  services: z.object({
    heading: shortText,
    description: longText,
    items: z.array(itemSchema).max(30)
  }).strict(),
  gallery: z.object({
    heading: shortText,
    description: longText,
    items: z.array(z.object({
      id: z.string().uuid(),
      imageUrl,
      altText: shortText,
      caption: shortText,
      category: shortText
    }).strict()).max(100)
  }).strict(),
  venue: z.object({
    heading: shortText,
    description: longText,
    address: shortText,
    hours: shortText,
    mapUrl: z.string().trim().max(2_048).refine((value) => {
      if (value === "") return true;
      try { return new URL(value).protocol === "https:"; } catch { return false; }
    }, "Map links must use HTTPS.")
  }).strict(),
  contact: z.object({
    phone: shortText,
    email: z.string().trim().max(254).refine((value) => value === "" || z.string().email().safeParse(value).success, "Enter a valid email address."),
    whatsapp: shortText,
    address: shortText
  }).strict(),
  socialLinks: z.array(z.object({
    platform: z.string().trim().min(1).max(40),
    label: shortText,
    url: z.string().url().max(2_048).refine((value) => value.startsWith("https://"), "Social links must use HTTPS.")
  }).strict()).max(12),
  footer: z.object({
    description: longText,
    copyright: shortText
  }).strict(),
  legal: z.object({
    terms: longText,
    privacy: longText,
    cookies: longText
  }).strict()
}).strict();

export type SiteContent = z.infer<typeof siteContentSchema>;

export const emptySiteContent: SiteContent = {
  siteName: "Greene Events Garden",
  tagline: "",
  navigation: [],
  hero: {
    eyebrow: "",
    heading: "A beautiful setting for memorable occasions",
    description: "",
    primaryActionLabel: "",
    primaryActionHref: "",
    backgroundImageUrl: ""
  },
  about: { eyebrow: "", heading: "Our Story", body: "", imageUrl: "", imageAltText: "" },
  events: { heading: "", description: "", items: [] },
  services: { heading: "", description: "", items: [] },
  gallery: { heading: "", description: "", items: [] },
  venue: { heading: "", description: "", address: "", hours: "", mapUrl: "" },
  contact: { phone: "", email: "", whatsapp: "", address: "" },
  socialLinks: [],
  footer: { description: "", copyright: "" },
  legal: { terms: "", privacy: "", cookies: "" }
};