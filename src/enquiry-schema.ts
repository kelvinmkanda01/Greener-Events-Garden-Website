import { z } from "zod";

export const enquiryStatuses = ["new", "contacted", "booked", "declined", "archived"] as const;
export type EnquiryStatus = typeof enquiryStatuses[number];

const optionalText = (max: number) => z.string().trim().max(max).optional().default("");

export const publicEnquirySchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  phone: optionalText(40),
  eventType: optionalText(100),
  eventDate: z.string().trim().max(10).refine(
    (value) => value === "" || (/^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value),
    "Enter a valid event date."
  ).default(""),
  guestCount: z.union([z.literal(""), z.coerce.number().int().min(1).max(10000)]).optional().default(""),
  message: z.string().trim().min(10).max(3000),
  website: optionalText(200),
  channel: z.enum(["whatsapp", "email"])
}).strict();

export const enquiryStatusSchema = z.object({
  status: z.enum(enquiryStatuses)
}).strict();
