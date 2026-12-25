// The message a tenant can send to the landlord.
// Before signing it asks for changes. After signing it asks for a fair understanding,
// because a signed line can't be taken back by a message.
export function makeMessage(findings, signed) {
  const asks = findings.map((f) => (signed ? f.signed : f.ask)).filter(Boolean);
  if (!asks.length) return "";
  const list = asks.map((a, i) => `${i + 1}. ${a}`).join("\n");
  return signed
    ? `Hello, I was reading our rent agreement again. I know we have already signed it, and I will follow it. To avoid any confusion later, could we settle these points now?\n\n${list}\n\nA short reply here is enough. Thank you.`
    : `Hello, thank you for sharing the rent agreement. I like the home and would like to go ahead. Before I sign, could we change these points?\n\n${list}\n\nI am happy to talk on a call. Thank you.`;
}
