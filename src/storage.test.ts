import test from "node:test";
import assert from "node:assert/strict";

// The storage helpers are pure at test time; no database or R2 account is contacted.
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

const {
  isAllowedImageType,
  isManagedMediaKey,
  isAllowedPublicMediaUrl,
  hasExpectedImageSignature
} = await import("./storage.js");

test("accepts only the supported image content types", () => {
  assert.equal(isAllowedImageType("image/jpeg"), true);
  assert.equal(isAllowedImageType("image/png"), true);
  assert.equal(isAllowedImageType("image/webp"), true);
  assert.equal(isAllowedImageType("image/avif"), true);
  assert.equal(isAllowedImageType("image/svg+xml"), false);
  assert.equal(isAllowedImageType("text/html"), false);
});

test("accepts only generated media object key shapes", () => {
  assert.equal(
    isManagedMediaKey("site-media/550e8400-e29b-41d4-a716-446655440000.webp"),
    true
  );
  assert.equal(isManagedMediaKey("site-media/../../private.jpg"), false);
  assert.equal(isManagedMediaKey("site-media/not-a-uuid.webp"), false);
  assert.equal(isManagedMediaKey("other-folder/image.jpg"), false);
});

test("restricts public media URLs to the exact managed HTTPS object path", () => {
  assert.equal(
    isAllowedPublicMediaUrl("https://media.example.test/assets/site-media/550e8400-e29b-41d4-a716-446655440000.webp"),
    true
  );
  for (const invalid of [
    "https://attacker.example/site-media/550e8400-e29b-41d4-a716-446655440000.webp",
    "http://media.example.test/assets/site-media/550e8400-e29b-41d4-a716-446655440000.webp",
    "https://media.example.test/unrelated/image.webp",
    "https://media.example.test/assets/site-media/not-a-uuid.webp",
    "https://media.example.test/assets/site-media/550e8400-e29b-41d4-a716-446655440000.webp?download=1",
    "https://media.example.test/assets/site-media/550e8400-e29b-41d4-a716-446655440000.webp#fragment",
    "https://user:pass@media.example.test/assets/site-media/550e8400-e29b-41d4-a716-446655440000.webp"
  ]) {
    assert.equal(isAllowedPublicMediaUrl(invalid), false, invalid);
  }
});

test("checks image file signatures instead of trusting Content-Type metadata", () => {
  assert.equal(hasExpectedImageSignature(Buffer.from([0xff, 0xd8, 0xff, 0xe0]), "image/jpeg"), true);
  assert.equal(hasExpectedImageSignature(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), "image/png"), true);
  assert.equal(hasExpectedImageSignature(Buffer.from("RIFF0000WEBP"), "image/webp"), true);
  assert.equal(hasExpectedImageSignature(Buffer.from("0000ftypavif"), "image/avif"), true);
  assert.equal(hasExpectedImageSignature(Buffer.from("<html>not an image</html>"), "image/jpeg"), false);
  assert.equal(hasExpectedImageSignature(Buffer.from("<svg></svg>"), "image/png"), false);
});
