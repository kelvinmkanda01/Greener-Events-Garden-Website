import { z } from "zod";
import { isAllowedPublicMediaUrl } from "./storage.js";

const shortText = z.string().trim().max(500);
const longText = z.string().trim().max(10_000);
const imageUrl = z.string().trim().max(2_048).refine(
  (value) => value === "" || isAllowedPublicMediaUrl(value),
  "Images must use a valid managed image URL from the configured Cloudflare media storage."
);

const internalOrExternalLink = z.string().trim().max(2_048).refine((value) => {
  if (value === "" || value.startsWith("mailto:") || value.startsWith("tel:")) return true;
  if (value.startsWith("/")) return !value.startsWith("//") && !value.includes("\\");
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.username === "" && url.password === "";
  } catch {
    return false;
  }
}, "Links must be safe relative paths, mail links, telephone links or HTTPS URLs.");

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
      try {
        const url = new URL(value);
        return url.protocol === "https:" && url.username === "" && url.password === "";
      } catch {
        return false;
      }
    }, "Map links must use HTTPS and cannot contain credentials.")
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
    url: z.string().url().max(2_048).refine((value) => {
      try {
        const url = new URL(value);
        return url.protocol === "https:" && url.username === "" && url.password === "";
      } catch {
        return false;
      }
    }, "Social links must be HTTPS URLs without embedded credentials.")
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
  siteName: "Greener Events Garden",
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
