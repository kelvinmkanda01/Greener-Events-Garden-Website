CREATE TABLE IF NOT EXISTS event_enquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL,
  email VARCHAR(254) NOT NULL,
  phone VARCHAR(40) NOT NULL DEFAULT '',
  event_type VARCHAR(100) NOT NULL DEFAULT '',
  event_date DATE,
  guest_count INTEGER CHECK (guest_count IS NULL OR guest_count BETWEEN 1 AND 10000),
  message TEXT NOT NULL CHECK (char_length(message) BETWEEN 10 AND 3000),
  status TEXT NOT NULL DEFAULT 'new'
    CHECK (status IN ('new', 'contacted', 'booked', 'declined', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS event_enquiries_created_at_idx
  ON event_enquiries (created_at DESC);

CREATE INDEX IF NOT EXISTS event_enquiries_status_created_at_idx
  ON event_enquiries (status, created_at DESC);
