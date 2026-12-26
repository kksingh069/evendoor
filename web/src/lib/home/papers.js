// The kinds of papers a home can hold. The ones we make ourselves get a date from our server.
export const KIND = {
  report: "Move-in report", moveout: "Move-out report", settlement: "Settlement", letter: "Letter to the landlord",
  agreement: "Rent agreement", receipt: "Deposit receipt", bill: "Bill or quote", other: "Something else",
};
export const isOurs = (kind) => ["report", "moveout", "settlement", "letter"].includes(kind);
export const ADDABLE = Object.keys(KIND).filter((k) => !isOurs(k));
