-- The landlord's answer to one finished report. What they are asked about is copied into
-- `snapshot`, so later changes by the tenant can never change what was agreed.
CREATE TABLE approvals (
  id          uuid        PRIMARY KEY,
  home_id     uuid        NOT NULL REFERENCES homes(id) ON DELETE CASCADE,
  paper_id    uuid        REFERENCES papers(id) ON DELETE SET NULL,
  sha256      text        NOT NULL,            -- the fingerprint of the PDF
  snapshot    jsonb       NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL,            -- only matters until there is an answer
  opened_at   timestamptz,
  closed_at   timestamptz,                     -- the tenant turned the link off
  answer      text        CHECK (answer IN ('agree', 'disagree')),
  name        text,
  reason      text,
  items       jsonb       NOT NULL DEFAULT '[]',
  device      text,
  email       text,                            -- only after they confirmed it with a code
  answered_at timestamptz
);
CREATE INDEX approvals_home ON approvals (home_id, created_at);
CREATE INDEX approvals_sha ON approvals (sha256);
CREATE UNIQUE INDEX approvals_one_link ON approvals (paper_id) WHERE closed_at IS NULL;
