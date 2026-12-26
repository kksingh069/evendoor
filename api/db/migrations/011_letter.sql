-- The letter that asks for the deposit is kept with the other papers of a home.
ALTER TABLE papers DROP CONSTRAINT papers_kind_check;
ALTER TABLE papers ADD CONSTRAINT papers_kind_check CHECK (kind IN ('report', 'moveout', 'settlement', 'letter', 'agreement', 'receipt', 'bill', 'other'));
