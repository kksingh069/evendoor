-- A private link that lets one person download everything they saved, for example when
-- they can't open their Google account any more. One link per person; a new one replaces it.
CREATE TABLE data_links (
  user_id    bigint      PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  token_hash text        NOT NULL UNIQUE,  -- never the real token
  expires_at timestamptz NOT NULL,
  opened_at  timestamptz,                  -- when it was first used
  created_at timestamptz NOT NULL DEFAULT now()
);
