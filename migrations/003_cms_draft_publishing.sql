-- Bring the original single-document site_content table up to the
-- draft/published CMS contract used by the current API. Preserve any content
-- written by an earlier version by copying it into both documents.
ALTER TABLE site_content
  ADD COLUMN IF NOT EXISTS draft_content JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS published_content JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS published_by TEXT;

UPDATE site_content
SET draft_content = CASE
      WHEN draft_content = '{}'::jsonb AND content <> '{}'::jsonb THEN content
      ELSE draft_content
    END,
    published_content = CASE
      WHEN published_content = '{}'::jsonb AND content <> '{}'::jsonb THEN content
      ELSE published_content
    END
WHERE content <> '{}'::jsonb;

ALTER TABLE site_content
  ADD CONSTRAINT site_content_version_positive CHECK (version > 0);
