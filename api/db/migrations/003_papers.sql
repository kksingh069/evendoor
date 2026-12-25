-- Papers kept with a home: the finished report PDF, the rent agreement, receipts.
-- Big files arrive in parts, because one request to our server may hold about 4 MB.
CREATE TABLE papers (
  id          uuid        PRIMARY KEY,
  home_id     uuid        NOT NULL REFERENCES homes(id) ON DELETE CASCADE,
  kind        text        NOT NULL CHECK (kind IN ('report', 'agreement', 'receipt', 'bill', 'other')),
  name        text        NOT NULL CHECK (char_length(name) <= 120),
  type        text        NOT NULL CHECK (type IN ('application/pdf', 'image/jpeg')),
  sha256      text        NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
  bytes       integer     NOT NULL CHECK (bytes > 0),
  parts       smallint    NOT NULL CHECK (parts BETWEEN 1 AND 5),
  parts_here  smallint[]  NOT NULL DEFAULT '{}',  -- complete when all parts are listed
  made_at     timestamptz NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX papers_home_idx ON papers (home_id);
