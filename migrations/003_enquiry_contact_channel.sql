ALTER TABLE event_enquiries
  ADD COLUMN IF NOT EXISTS contact_channel TEXT NOT NULL DEFAULT 'whatsapp'
  CHECK (contact_channel IN ('whatsapp','email'));
