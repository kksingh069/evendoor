-- Emailing the finished PDF. An address must be confirmed with a code first, so nobody can
-- use Evendoor to write to strangers. No address is kept here, only a scrambled form of it.
CREATE TABLE email_codes (
  who        text        PRIMARY KEY,        -- the scrambled address
  code_hash  text        NOT NULL,
  tries      int         NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL
);

-- A PDF on its way. What it says is removed as soon as the email is out.
CREATE TABLE report_mails (
  id         uuid        PRIMARY KEY,        -- made by the phone, so a repeat is never sent twice
  data       jsonb,
  arrived    int[]       NOT NULL DEFAULT '{}',
  sent_at    timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX report_mails_created ON report_mails (created_at);
