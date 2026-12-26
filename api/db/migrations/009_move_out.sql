-- Moving out: the same photos again, each one next to its move-in photo.
ALTER TABLE photos ADD COLUMN stage text NOT NULL DEFAULT 'in' CHECK (stage IN ('in', 'out'));
ALTER TABLE photos ADD COLUMN before_id uuid;  -- the move-in photo it repeats; none for new damage

ALTER TABLE papers DROP CONSTRAINT papers_kind_check;
ALTER TABLE papers ADD CONSTRAINT papers_kind_check CHECK (kind IN ('report', 'moveout', 'agreement', 'receipt', 'bill', 'other'));
