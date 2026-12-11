import test from "node:test";
import assert from "node:assert/strict";

process.env.NODE_ENV = "test";
process.env.APP_ORIGIN = "https://greener.example.test";
process.env.DATABASE_URL = "postgresql://test:test@localhost:5432/test";
process.env.ADMIN_EMAIL = "owner@example.test";
process.env.ADMIN_PASSWORD_HASH = "$argon2id$test-hash-placeholder-value";
process.env.R2_ACCOUNT_ID = "test-account";
process.env.R2_ACCESS_KEY_ID = "test-access-key";
process.env.R2_SECRET_ACCESS_KEY = "test-secret-key";
process.env.R2_BUCKET_NAME = "test-bucket";
process.env.R2_PUBLIC_BASE_URL = "https://media.example.test/assets";

const { emptySiteContent, siteContentSchema } = await import("./content-schema.js");

test("the initial content document is valid and contains no image assets", () => {
  const parsed = siteContentSchema.safeParse(emptySiteContent);
  if (!parsed.success) assert.fail(JSON.stringify(parsed.error.issues));
  assert.equal(parsed.success, true);
  assert.equal(emptySiteContent.hero.backgroundImageUrl, "");
  assert.equal(emptySiteContent.about.imageUrl, "");
  assert.deepEqual(emptySiteContent.gallery.items, []);
});

test("rejects unknown fields so typos do not silently enter the CMS", () => {
  const parsed = siteContentSchema.safeParse({ ...emptySiteContent, unknownField: true });
  assert.equal(parsed.success, false);
});

test("rejects external image URLs and non-HTTPS social links", () => {
  const badImage = {
    ...emptySiteContent,
    hero: { ...emptySiteContent.hero, backgroundImageUrl: "https://untrusted.example/photo.jpg" }
  };
  assert.equal(siteContentSchema.safeParse(badImage).success, false);

  const badSocial = {
    ...emptySiteContent,
    socialLinks: [{ platform: "Example", label: "Example", url: "http://example.com" }]
  };
  assert.equal(siteContentSchema.safeParse(badSocial).success, false);
});

test("accepts images only from the configured Cloudflare media path", () => {
  const withManagedImage = {
    ...emptySiteContent,
    hero: {
      ...emptySiteContent.hero,
      backgroundImageUrl: "https://media.example.test/assets/site-media/550e8400-e29b-41d4-a716-446655440000.webp"
    }
  };
  const parsed = siteContentSchema.safeParse(withManagedImage);
  if (!parsed.success) assert.fail(JSON.stringify(parsed.error.issues));
  assert.equal(parsed.success, true);
});