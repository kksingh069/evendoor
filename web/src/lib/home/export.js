// Puts everything a person saved into one ZIP file, made in their own browser.
import { strToU8, Zip, ZipPassThrough } from "fflate";
import { CHECKS, itemName } from "./checklist";
import { showDay, showTime } from "./dates";
import { isAfter } from "./moveout";
import { KIND } from "./papers";
import { rupees } from "../money";
import { fingerprint } from "./photo";

// Names people typed can hold / or : which a computer doesn't allow in a file name.
export const safeName = (s) => String(s).replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().replace(/^\.+|\.+$/g, "").slice(0, 80) || "Untitled";

// Two files with one name would hide each other, so the second becomes "name 2".
export function namer() {
  const used = new Set();
  return (folder, name, end = "") => {
    let path = `${folder}${name}${end}`;
    for (let n = 2; used.has(path.toLowerCase()); n++) path = `${folder}${name} ${n}${end}`;
    used.add(path.toLowerCase());
    return path;
  };
}

export function notesOf(home) {
  const lines = [home.name, `Moved in: ${showDay(home.moveIn)}`];
  if (home.tenant) lines.push(`Tenant: ${home.tenant}`);
  if (home.owner) lines.push(`Owner: ${home.owner}`);
  for (const room of home.rooms) {
    lines.push("", room.name);
    for (const [id, c] of Object.entries(room.checks)) {
      if (!c.state && !c.note) continue;
      const about = [c.state === "problem" ? "Problem" : c.state === "ok" ? "Fine" : "Not marked", c.kinds?.join(", "), c.note].filter(Boolean).join(". ");
      lines.push(`  ${CHECKS[id]?.name ?? id}: ${about}`);
    }
  }
  if (home.moveOut) {
    lines.push("", `Moving out: ${showDay(home.moveOut.day)}`);
    for (const [key, c] of Object.entries(home.moveOut.checks)) {
      const about = [c.state === "changed" ? "Changed" : c.state === "same" ? "Same" : "Not marked", c.kinds.join(", "), c.note].filter(Boolean).join(". ");
      lines.push(`  ${itemName(home.rooms, key)}: ${about}`);
    }
  }
  for (const a of (home.approvals ?? []).filter((x) => x.answer)) {
    lines.push("", `Landlord's answer: ${a.answer === "agree" ? "Agreed" : "Disagreed"}`, `  Name written: ${a.name}`, `  When: ${showTime(a.answered)}`);
    if (a.reason) lines.push(`  They wrote: ${a.reason}`);
    if (a.items.length) lines.push(`  They marked: ${a.items.map((i) => itemName(home.rooms, i)).join("; ")}`);
    if (a.photos?.length) lines.push(`  They added ${a.photos.length} ${a.photos.length === 1 ? "photo" : "photos"}, in the folder "Landlord's photos"`);
    lines.push(`  Fingerprint of the PDF: ${a.sha}`);
  }
  const s = home.settlement;
  if (s?.cuts.length || s?.settled) {
    lines.push("", `Deposit: ${rupees(s.deposit)}`);
    for (const c of s.cuts) lines.push(`  ${rupees(c.amount)}: ${c.why}. ${c.reply?.accept ? "Accepted" : "Not agreed"}`);
    if (s.settled) lines.push(`  Settled on ${showTime(s.settled)}. Comes back: ${rupees(s.sums.refund)}`);
  }
  return lines.join("\r\n");
}

// `get` fetches one file. Files go in one after another, so a phone never holds two copies of all of them.
export async function makeZip(homes, get, say) {
  const parts = [];
  const theirs = (home) => [
    ...(home.approvals ?? []).flatMap((a) => (a.photos ?? []).map((p) => ({ ...p, approval: a.id, name: "Photo from the landlord" }))),
    ...(home.settlement?.bills ?? []).map((p) => ({ ...p, approval: home.settlement.id, name: "Bill" })),
  ];
  const of = homes.reduce((n, h) => n + h.photos.length + h.papers.length + theirs(h).length, 0);
  let done = 0;
  let failed = 0;
  const zip = new Zip((err, chunk) => { if (err) throw err; parts.push(chunk); });
  const put = (path, bytes) => { const f = new ZipPassThrough(path); zip.add(f); f.push(bytes, true); };
  const folderOf = namer();
  for (const home of homes) {
    const folder = `${folderOf("", safeName(home.name))}/`;
    const name = namer();
    put(name(folder, "Notes", ".txt"), strToU8(`\ufeff${notesOf(home)}`)); // the mark at the start keeps Hindi readable in Notepad
    const files = [
      ...home.photos.map((p) => ({ p, load: () => get.photo(home.id, p.id), path: () => name(`${folder}${isAfter(p) ? "Move-out photos" : "Photos"}/`, safeName(`${home.rooms.find((r) => r.id === p.room)?.name ?? "Room"} - ${CHECKS[p.check]?.name ?? p.check}`), ".jpg") })),
      ...home.papers.map((p) => ({ p, load: () => get.paper(home.id, p), path: () => name(`${folder}Papers/`, `${KIND[p.kind]} - ${safeName(p.name.replace(/\.\w+$/, ""))}`, p.type === "application/pdf" ? ".pdf" : ".jpg") })),
      ...theirs(home).map((p) => ({ p, load: () => get.landlordPhoto(home.id, p.approval, p.id), path: () => name(`${folder}Landlord's photos/`, p.name, ".jpg") })),
    ];
    for (const { p, load, path } of files) {
      const blob = await load().catch((err) => { if (err.offline || err.code === "link_over") throw err; return null; });
      if (blob && (await fingerprint(blob)) === p.sha) put(path(), new Uint8Array(await blob.arrayBuffer()));
      else failed++;
      say(++done, of);
    }
  }
  zip.end();
  return { blob: new Blob(parts, { type: "application/zip" }), files: of - failed, failed };
}
