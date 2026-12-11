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

test("accepts only generated managed image URLs from the configured Cloudflare media path", () => {
  const valid = "https://media.example.test/assets/site-media/550e8400-e29b-41d4-a716-446655440000.webp";
  const withManagedImage = {
    ...emptySiteContent,
    hero: { ...emptySiteContent.hero, backgroundImageUrl: valid }
  };
  assert.equal(siteContentSchema.safeParse(withManagedImage).success, true);

  for (const invalid of [
    "https://media.example.test/assets/site-media/not-a-generated-name.webp",
    "https://media.example.test/assets/site-media/550e8400-e29b-41d4-a716-446655440000.webp/extra",
    "https://media.example.test/assets/site-media/550e8400-e29b-41d4-a716-446655440000.webp?download=1",
    "https://media.example.test/assets/site-media/550e8400-e29b-41d4-a716-446655440000.webp#fragment"
  ]) {
    const bad = {
      ...emptySiteContent,
      hero: { ...emptySiteContent.hero, backgroundImageUrl: invalid }
    };
    assert.equal(siteContentSchema.safeParse(bad).success, false, invalid);
  }
});

test("rejects protocol-relative and credential-bearing navigation URLs", () => {
  for (const href of ["//attacker.example/path", "/\\\\attacker.example/path", "https://user:pass@example.com/"]) {
    const bad = {
      ...emptySiteContent,
      navigation: [{ label: "External", href }]
    };
    assert.equal(siteContentSchema.safeParse(bad).success, false, href);
  }
});
