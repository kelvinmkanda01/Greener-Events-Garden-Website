import test from "node:test";
import assert from "node:assert/strict";
import { publicEnquirySchema, enquiryStatusSchema } from "./enquiry-schema.js";

const valid = {
  name: "Jane Example",
  email: "jane@example.com",
  phone: "+265 999 000 000",
  eventType: "Wedding",
  eventDate: "2027-06-12",
  guestCount: 120,
  message: "We would like to enquire about hosting our wedding.",
  channel: "whatsapp"
};

test("accepts a valid event enquiry and normalises optional fields", () => {
  const result = publicEnquirySchema.safeParse(valid);
  assert.equal(result.success, true);
  if (result.success) assert.equal(result.data.website, "");
});

test("rejects invalid email, short messages and excessive guest counts", () => {
  assert.equal(publicEnquirySchema.safeParse({ ...valid, email: "not-an-email" }).success, false);
  assert.equal(publicEnquirySchema.safeParse({ ...valid, message: "Hi" }).success, false);
  assert.equal(publicEnquirySchema.safeParse({ ...valid, guestCount: 10001 }).success, false);
});

test("rejects malformed dates and unknown fields", () => {
  assert.equal(publicEnquirySchema.safeParse({ ...valid, eventDate: "12/06/2027" }).success, false);
  assert.equal(publicEnquirySchema.safeParse({ ...valid, admin: true }).success, false);
});

test("accepts only known enquiry workflow statuses", () => {
  for (const status of ["new", "contacted", "booked", "declined", "archived"]) {
    assert.equal(enquiryStatusSchema.safeParse({ status }).success, true);
  }
  assert.equal(enquiryStatusSchema.safeParse({ status: "deleted" }).success, false);
});
