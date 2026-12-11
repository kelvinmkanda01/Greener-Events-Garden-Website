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
  isAllowedPublicMediaUrl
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
  assert.equal(isManagedMediaKey("other-folder/image.jpg"), false);
});

test("restricts public media URLs to the configured HTTPS host and path", () => {
  assert.equal(
    isAllowedPublicMediaUrl("https://media.example.test/assets/site-media/image.webp"),
    true
  );
  assert.equal(
    isAllowedPublicMediaUrl("https://attacker.example/site-media/image.webp"),
    false
  );
  assert.equal(
    isAllowedPublicMediaUrl("http://media.example.test/assets/site-media/image.webp"),
    false
  );
  assert.equal(
    isAllowedPublicMediaUrl("https://media.example.test/unrelated/image.webp"),
    false
  );
});
