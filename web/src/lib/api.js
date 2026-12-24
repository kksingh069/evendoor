// Talks to the Evendoor API.
export const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(message, { code, field, offline = false } = {}) {
    super(message);
    this.code = code;
    this.field = field;
    this.offline = offline;
  }
}

async function call(path, options) {
  let res;
  try {
    res = await fetch(`${API_URL}${path}`, { ...options, signal: AbortSignal.timeout(15000) });
  } catch {
    throw new ApiError("We couldn't reach Evendoor. Check your internet and try again. Your answers are still here.", { offline: true });
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(body?.error?.message || "Something went wrong. Please try again.", body?.error);
  return body;
}

export const getPass = () => call("/v1/pass", { cache: "no-store" });
export const getStats = () => call("/v1/stats");
export const sendReport = (report) =>
  call("/v1/reports", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(report) });
