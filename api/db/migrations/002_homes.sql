-- Phase 3: accounts, move-in reports with their photos, and PDF seals.
-- None of these tables is linked to the survey's `reports`: a survey answer stays anonymous.

CREATE TABLE users (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  google_id  text        NOT NULL UNIQUE,
  email      text        NOT NULL,
  name       text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE sessions (
  token_hash text        PRIMARY KEY,  -- never the real token
  user_id    bigint      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX sessions_user_idx ON sessions (user_id);

-- One move-in report. `data` holds the rooms, checks and notes, checked by the API.
CREATE TABLE homes (
  id          uuid        PRIMARY KEY,  -- made on the phone, so it exists before there is internet
  user_id     bigint      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  data        jsonb       NOT NULL,
  changed_at  timestamptz NOT NULL,     -- the phone's clock: the newest change wins
  received_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX homes_user_idx ON homes (user_id);

CREATE TABLE photos (
  id          uuid        PRIMARY KEY,
  home_id     uuid        NOT NULL REFERENCES homes(id) ON DELETE CASCADE,
  room_id     text        NOT NULL,
  check_id    text        NOT NULL,
  source      text        NOT NULL CHECK (source IN ('camera', 'gallery')),
  sha256      text        NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
  bytes       integer     NOT NULL CHECK (bytes > 0),
  taken_at    timestamptz NOT NULL,     -- the phone's clock, which can be wrong
  received_at timestamptz NOT NULL DEFAULT now()  -- our clock
);
CREATE INDEX photos_home_idx ON photos (home_id);

-- Uploads this month, kept even when a photo is deleted: the storage plan counts uploads.
CREATE TABLE storage_use (
  month   text    PRIMARY KEY,  -- "2026-12"
  uploads integer NOT NULL DEFAULT 0
);

-- The fingerprint of a finished PDF and when we first saw it. Not the PDF, not who sent it.
CREATE TABLE seals (
  sha256    text        PRIMARY KEY CHECK (sha256 ~ '^[0-9a-f]{64}$'),
  sealed_at timestamptz NOT NULL DEFAULT now()
);
