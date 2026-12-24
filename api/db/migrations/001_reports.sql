-- One row = one past rental, told by the tenant. No name, phone, email or IP is stored here.
-- The CHECK rules repeat what the API checks, so bad data can't get in by any other road.
CREATE TABLE reports (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  submission_id  uuid        NOT NULL UNIQUE,  -- made by the browser; a double tap sends the same one
  city           text        NOT NULL CHECK (city IN ('delhi-ncr', 'bengaluru')),
  area           text        CHECK (char_length(area) <= 40),  -- never published in Phase 1
  home_type      text        NOT NULL CHECK (home_type IN ('room', '1bhk', '2bhk', '3bhk')),
  moved_out_year smallint    NOT NULL CHECK (moved_out_year BETWEEN 2015 AND 2100),
  rent           integer     NOT NULL CHECK (rent BETWEEN 1000 AND 1000000),
  deposit        integer     NOT NULL CHECK (deposit BETWEEN 500 AND 10000000),
  returned       integer     NOT NULL CHECK (returned >= 0),
  outcome        text        NOT NULL CHECK (outcome IN ('full', 'partial', 'none', 'waiting')),
  reasons        text[]      NOT NULL DEFAULT '{}',
  refund_time    text        CHECK (refund_time IN ('week', 'month', 'quarter', 'longer')),
  had_photos     boolean     NOT NULL,
  would_send     text        NOT NULL CHECK (would_send IN ('yes', 'no', 'unsure')),
  hidden         boolean     NOT NULL DEFAULT false,  -- set by hand if a report is clearly fake
  created_at     timestamptz NOT NULL DEFAULT now(),
  CHECK (returned <= deposit),
  CHECK (outcome <> 'full'    OR returned = deposit),
  CHECK (outcome <> 'partial' OR (returned > 0 AND returned < deposit)),
  CHECK (outcome NOT IN ('none', 'waiting') OR returned = 0)
);

CREATE INDEX reports_city_idx ON reports (city) WHERE NOT hidden;

-- Counts how many reports came from one connection today. The connection is a
-- scrambled code, not an IP address, and it is never linked to a report.
CREATE TABLE daily_limits (
  day   date    NOT NULL,
  who   text    NOT NULL,
  count integer NOT NULL DEFAULT 0,
  PRIMARY KEY (day, who)
);
