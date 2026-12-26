-- Settling the deposit. The link itself is an approval of kind 'settle'; the money is here.
ALTER TABLE approvals ADD COLUMN kind text NOT NULL DEFAULT 'report' CHECK (kind IN ('report', 'settle'));

CREATE TABLE settlements (
  approval_id uuid        PRIMARY KEY REFERENCES approvals(id) ON DELETE CASCADE,
  deposit     integer     NOT NULL CHECK (deposit > 0),            -- whole rupees
  turn        text        NOT NULL DEFAULT 'landlord' CHECK (turn IN ('landlord', 'tenant', 'done')),
  round       smallint    NOT NULL DEFAULT 1,
  cuts        jsonb       NOT NULL DEFAULT '[]',                   -- how they stand now
  history     jsonb       NOT NULL DEFAULT '[]',                   -- every step, never changed
  settled_at  timestamptz
);

ALTER TABLE papers DROP CONSTRAINT papers_kind_check;
ALTER TABLE papers ADD CONSTRAINT papers_kind_check CHECK (kind IN ('report', 'moveout', 'settlement', 'agreement', 'receipt', 'bill', 'other'));
