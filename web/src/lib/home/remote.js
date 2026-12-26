// Talks to the API for sign-in, the safe copy and seals.
import { API_URL, ApiError } from "@/lib/api";

const offline = () => new ApiError("No internet.", { offline: true });

async function ask(url, options, ms = 30000) {
  let res;
  try {
    res = await fetch(url, { ...options, signal: AbortSignal.timeout(ms) });
  } catch {
    throw offline();
  }
  if (res.ok) return res;
  const body = await res.json().catch(() => null);
  // A broken connection on the way can also look like a server error without our message.
  if (!body?.error) throw offline();
  throw new ApiError(body.error.message, body.error);
}

// For reading only: a weak network often drops one request and lets the next one through.
const twice = (read) => read().catch((err) => (err.offline ? read() : Promise.reject(err)));

export async function send(method, path, body) {
  const res = await ask(`/api${path}`, { method, cache: "no-store", ...(body && { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }) });
  return res.status === 204 ? null : res.json();
}
export const me = () => send("GET", "/auth/me").catch(() => ({ ready: false, user: null }));

export async function sendPhoto(p) {
  const about = new URLSearchParams({ room: p.room, check: p.check, source: p.source, sha: p.sha, taken: p.taken, stage: p.stage ?? "in", ...(p.before && { before: p.before }) });
  const res = await ask(`/api/v1/homes/${p.home}/photos/${p.id}?${about}`, { method: "PUT", headers: { "content-type": "image/jpeg" }, body: p.blob }, 90000);
  return res.json();
}
export const getPhoto = async (home, id) => (await ask(`/api/v1/homes/${home}/photos/${id}`, {}, 90000)).blob();

const PART = 3 * 1024 * 1024; // one request to our server may hold about 4 MB
export async function sendPaper(p) {
  const parts = Math.ceil(p.blob.size / PART);
  let received;
  for (let part = 0; part < parts; part++) {
    const about = new URLSearchParams({ kind: p.kind, name: p.name, type: p.type, sha: p.sha, made: p.made, bytes: p.blob.size, parts, part });
    const res = await ask(`/api/v1/homes/${p.home}/papers/${p.id}?${about}`, { method: "PUT", headers: { "content-type": "application/octet-stream" }, body: p.blob.slice(part * PART, (part + 1) * PART) }, 120000);
    received = (await res.json()).received;
  }
  return received;
}
export async function getPaper(home, p) {
  const parts = [];
  for (let i = 0; i < p.parts; i++) parts.push(await (await ask(`/api/v1/homes/${home}/papers/${p.id}/${i}`, {}, 120000)).blob());
  return new Blob(parts, { type: p.type });
}

// ---- emailing the PDF ----
// Straight to the API, like seals, so its daily limits see the visitor and not our website.
const direct = async (path, body) => (await ask(`${API_URL}/v1/report-mail${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }, 60000)).json();
export const mailCode = (email) => direct("/code", { email });
export const confirmCode = async (email, code) => (await direct("/confirm", { email, code })).pass;
export const myMailPass = () => send("POST", "/v1/report-mail/my-pass"); // for the signed-in address

export async function mailReport({ id, email, pass, report, paper }) {
  const parts = Math.ceil(paper.blob.size / PART);
  let { sent } = await direct("", { id, email, pass, report, file: { name: paper.name, sha: paper.sha, parts } });
  for (let part = 0; part < parts && !sent; part++) {
    const body = paper.blob.slice(part * PART, (part + 1) * PART);
    ({ sent } = await (await ask(`${API_URL}/v1/report-mail/${id}/${part}`, { method: "PUT", headers: { "content-type": "application/octet-stream" }, body }, 120000)).json());
  }
}

// Reads everything for the download page: with a private link's code, or as the person signed in.
export function dataSource(code) {
  const base = `/api/v1/${code ? "my-data" : "homes"}`;
  const options = { cache: "no-store", ...(code && { headers: { authorization: `Bearer ${code}` } }) };
  return {
    list: async () => (await (await ask(base, options)).json()).homes,
    photo: async (home, id) => (await ask(`${base}/${home}/photos/${id}`, options, 90000)).blob(),
    landlordPhoto: async (home, approval, id) => (await ask(`${base}/${home}/approvals/${approval}/photos/${id}`, options, 90000)).blob(),
    async paper(home, p) {
      const parts = [];
      for (let i = 0; i < p.parts; i++) parts.push(await (await ask(`${base}/${home}/papers/${p.id}/${i}`, options, 120000)).blob());
      return new Blob(parts, { type: p.type });
    },
  };
}

// ---- the landlord ----
export const makeLink = (home, paper) => send("POST", `/v1/homes/${home}/approvals`, { paper });
export const closeLink = (home, id) => send("DELETE", `/v1/homes/${home}/approvals/${id}`);

export const makeSettlement = (home, paper, deposit) => send("POST", `/v1/homes/${home}/settlement`, { paper, deposit });
export const replyToCuts = (home, id, round, replies) => send("POST", `/v1/homes/${home}/settlement/${id}/reply`, { round, replies });

export const landlordPhotoUrl = (home, approval, id) => `/api/v1/homes/${home}/approvals/${approval}/photos/${id}`;

// Everything the landlord's page needs, with the code from their link.
export function landlordSource(code) {
  const base = "/api/v1/approvals";
  const headers = { authorization: `Bearer ${code}` };
  const post = async (url, body) => (await ask(url, { method: "POST", headers: { ...headers, "content-type": "application/json" }, body: JSON.stringify(body) }, 60000)).json();
  return {
    open: async () => (await ask(base, { headers, cache: "no-store" })).json(),
    photo: (id) => twice(async () => (await ask(`${base}/photos/${id}`, { headers }, 90000)).blob()),
    async pdf(parts) {
      const all = [];
      for (let i = 0; i < parts; i++) all.push(await (await ask(`${base}/paper/${i}`, { headers }, 120000)).blob());
      return new Blob(all, { type: "application/pdf" });
    },
    sendPhoto: (p) => ask(`${base}/photos/${p.id}?sha=${p.sha}`, { method: "PUT", headers: { ...headers, "content-type": "image/jpeg" }, body: p.blob }, 90000),
    answer: (body) => post(`${base}/answer`, body),
    copy: (email, pass) => post(`${base}/copy`, { email, pass }),
    settlement: async () => (await ask("/api/v1/settle", { headers, cache: "no-store" })).json(),
    sendCuts: (body) => post("/api/v1/settle/cuts", body),
  };
}

// Seals go straight to the API, so its daily limit sees the visitor and not our website.
export async function seal(sha) {
  const res = await ask(`${API_URL}/v1/seals`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ sha256: sha }) });
  return (await res.json()).sealedAt;
}
// { sealedAt, landlord }, or null for a file we never saw.
export async function sealOf(sha) {
  try {
    return await (await ask(`${API_URL}/v1/seals/${sha}`, {})).json();
  } catch (err) {
    if (err.code === "not_sealed") return null;
    throw err;
  }
}
