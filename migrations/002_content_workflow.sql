ALTER TABLE site_content
  ADD COLUMN IF NOT EXISTS draft_content JSONB,
  ADD COLUMN IF NOT EXISTS published_content JSONB,
  ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS published_by TEXT;

UPDATE site_content
SET draft_content = COALESCE(draft_content, content, '{}'::jsonb),
    published_content = COALESCE(published_content, content, '{}'::jsonb)
WHERE draft_content IS NULL OR published_content IS NULL;

ALTER TABLE site_content
  ALTER COLUMN draft_content SET DEFAULT '{}'::jsonb,
  ALTER COLUMN draft_content SET NOT NULL,
  ALTER COLUMN published_content SET DEFAULT '{}'::jsonb,
  ALTER COLUMN published_content SET NOT NULL;

CREATE TABLE IF NOT EXISTS media_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  object_key TEXT NOT NULL UNIQUE,
  public_url TEXT NOT NULL,
  original_name TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL CHECK (size_bytes > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS media_assets_created_at_idx
  ON media_assets (created_at DESC);

CREATE INDEX IF NOT EXISTS admin_sessions_email_idx
  ON admin_sessions (email);