-- For the admin area: who came back, whom to contact, and a record of what the admin did.
ALTER TABLE users ADD COLUMN last_seen_at timestamptz;
ALTER TABLE users ADD COLUMN follow_up_on date;

CREATE TABLE admin_notes (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    bigint      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body       text        NOT NULL CHECK (char_length(body) BETWEEN 1 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX admin_notes_user_idx ON admin_notes (user_id);

-- Not linked to users, so the record stays when an account is deleted.
-- It holds the account's number, never the person's name or email.
CREATE TABLE admin_log (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  admin      text        NOT NULL,
  action     text        NOT NULL,
  about      text        NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
