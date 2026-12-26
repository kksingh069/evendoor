-- The landlord's own photos, and one reminder for the tenant when there is no answer.
ALTER TABLE approvals ADD COLUMN photos jsonb NOT NULL DEFAULT '[]';  -- the ones sent with the answer
ALTER TABLE approvals ADD COLUMN reminded_at timestamptz;

CREATE TABLE approval_photos (
  id          uuid        PRIMARY KEY,         -- made by the phone, so a repeat is stored once
  approval_id uuid        NOT NULL REFERENCES approvals(id) ON DELETE CASCADE,
  sha256      text        NOT NULL,
  bytes       int         NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX approval_photos_approval ON approval_photos (approval_id);
