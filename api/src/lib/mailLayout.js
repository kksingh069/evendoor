// The one look every Evendoor email shares. A template only says what to write; this turns
// it into HTML and into plain text, so both always say the same thing.
//
// A block is one of:
//   "Some words"                          a paragraph
//   { facts: [["When", "26 Dec"]] }       label and value rows
//   { list: [{ text, note, done }] }      things, each with an optional small note
//   { steps: [["Do this", "Because"]] }   what to do, one after the other
//   { code: "123456" }                    a sign-in code
//   { quote: "…" }                        someone's own words
//
// picture: { file, says }. A file in web/public/email, 1200 wide and shown at 600. "says" means
// the title is already drawn in the picture, in the brand's own font (mail apps can't load it).
//
// The email is dark by itself, because Gmail never tells an email which theme it is shown in.
// Apps that do tell (Apple Mail, for one) get the light colours when they are in light mode.
//
// Mail apps ignore most modern CSS, so this uses tables and inline styles. Everything is
// escaped here: a template can never put a person's text into the HTML by mistake.
const BRAND = {
  name: "Evendoor",
  page: "#0d0907", ink: "#f6ead6", soft: "#b9ab95", line: "#5d4c3b",
  light: { page: "#e9e0cd", ink: "#2b1d12", soft: "#5a4634", line: "#a8967c" },
  button: "#e6dcc6", onButton: "#2b1d12", corner: 2, // the paper tag from the website
  font: "'Trebuchet MS',Verdana,sans-serif",
  links: [["My homes", "/app"], ["Check an agreement", "/agreement"], ["Privacy", "/privacy"]],
};

export const escapeHtml = (value = "") => String(value).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const e = escapeHtml;
const { page, ink, soft, line, button: main, onButton, font } = BRAND;
const table = (inside, style = "") => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;${style}">${inside}</table>`;
// Gmail turns addresses into links by itself, in a blue that can't be read on a dark page.
// Making the link first keeps our own colour.
const linked = (words) => e(words).replace(/(https?:\/\/[^\s&<>]+)|([\w.+-]+@[\w-]+(?:\.[\w-]+)+)/g, (found, url) => `<a class="t" href="${url ? found : `mailto:${found}`}" style="color:${ink}">${found}</a>`);
const small = (words) => `<span class="s" style="color:${soft}">${e(words)}</span>`;

// Each step has its own small photo (step-1.jpg and so on).
const steps = (items, site) => table(items.map(([head, words], i) => `<tr><td width="126" style="width:126px;padding:0 0 22px;vertical-align:top"><img src="${e(site)}/email/step-${i + 1}.jpg" width="104" height="104" alt="" style="display:block;width:104px;height:104px;border:0"></td><td style="padding:0 0 22px;vertical-align:middle"><b style="font-size:18px;line-height:1.3">${e(head)}</b><br>${small(words)}</td></tr>`).join(""), "margin:10px 0 8px");
const list = (items) => table(items.map((x) => `<tr><td class="l" style="padding:13px 0;border-bottom:1px solid ${line}"><b>${e(x.text)}</b>${x.note ? `<br>${small(x.note)}` : ""}</td></tr>`).join(""), "margin:2px 0 28px");

function blockHtml(b, site) {
  if (typeof b === "string") return `<p style="margin:0 0 18px">${linked(b)}</p>`;
  if (b.facts) return table(b.facts.map(([k, v]) => `<tr><td class="s l" width="130" style="width:130px;padding:12px 14px 12px 0;border-bottom:1px dotted ${line};color:${soft};vertical-align:top">${e(k)}</td><td class="l" style="padding:12px 0;border-bottom:1px dotted ${line};word-break:break-word">${linked(v)}</td></tr>`).join(""), "margin:2px 0 28px");
  if (b.list) return list(b.list, site);
  if (b.steps) return steps(b.steps, site);
  if (b.code) return `<p style="margin:4px 0 26px;font-family:Consolas,Menlo,monospace;font-size:52px;font-weight:700;letter-spacing:8px;line-height:1.1;color:${ink}" class="t">${e(b.code)}</p>`;
  if (b.quote) return `<p style="margin:0 0 24px;font-size:21px;line-height:1.4">&#8220;${e(b.quote)}&#8221;</p>`;
  throw new Error("Unknown email block");
}

function blockText(b) {
  if (typeof b === "string") return b;
  if (b.facts) return b.facts.map(([k, v]) => `${k}: ${v}`).join("\n");
  if (b.list) return b.list.map((x) => `- ${x.text}${x.done ? " (done)" : ""}${x.note ? ` (${x.note})` : ""}`).join("\n");
  if (b.steps) return b.steps.map(([head, words], i) => `${i + 1}. ${head}\n   ${words}`).join("\n");
  return b.code ?? `"${b.quote}"`;
}

// preview: the grey words an inbox shows after the subject.
// why:     one sentence on why this person got the email.
export function layout({ site, preview, title, picture, blocks, button, after = [], why, unsubscribeUrl }) {
  const links = BRAND.links.map(([label, path]) => [label, `${site}${path}`]);
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark light"><meta name="supported-color-schemes" content="dark light"><title>${e(title)}</title>
<style>:root{color-scheme:dark light}@media (prefers-color-scheme:light){.p{background:${BRAND.light.page}!important}.t{color:${BRAND.light.ink}!important}.s{color:${BRAND.light.soft}!important}.l{border-color:${BRAND.light.line}!important}.b{background:#17403f!important}.b a{color:#f6ead6!important}}@media (max-width:480px){.pad{padding-left:22px!important;padding-right:22px!important}}</style></head>
<body class="p" bgcolor="${page}" style="margin:0;padding:0;background:${page}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${e(preview)}${"&#847;&zwnj;&nbsp;".repeat(60)}</div>
<table role="presentation" class="p" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${page}" style="border-collapse:collapse;background:${page}"><tr><td align="center">
<table role="presentation" class="t" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;border-collapse:collapse;font-family:${font};font-size:17px;line-height:1.55;color:${ink}">
<tr><td style="padding:0"><a href="${e(site)}" style="display:block;color:${ink};text-decoration:none"><img src="${e(site)}/email/${picture.file}" width="600" alt="${picture.says ? e(title) : BRAND.name}" style="display:block;width:100%;height:auto;border:0;font-size:32px;line-height:1.2;font-weight:700;color:${ink}"></a></td></tr>
<tr><td class="pad" style="padding:${picture.says ? 26 : 30}px 32px 14px">
${picture.says ? "" : `<h1 class="t" style="margin:0 0 18px;font-size:32px;line-height:1.15;font-weight:700;color:${ink};word-break:break-word">${e(title)}</h1>`}
${blocks.map((b) => blockHtml(b, site)).join("\n")}
${button ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 30px"><tr><td class="b" bgcolor="${main}" style="background:${main};border-radius:${BRAND.corner}px"><a href="${e(button.url)}" style="display:inline-block;padding:15px 28px;color:${onButton};font-size:17px;line-height:1.2;font-weight:700;text-decoration:none">${e(button.label)}</a></td></tr></table>` : ""}
${after.map((b) => blockHtml(b, site)).join("\n")}
</td></tr>
<tr><td class="pad" style="padding:0 32px 44px">${table(`<tr><td class="l" width="46" style="width:46px;padding-top:22px;border-top:1px solid ${line};vertical-align:top"><img src="${e(site)}/email/logo.png" width="30" height="30" alt="" style="display:block;border:0"></td><td class="s l" style="padding-top:20px;border-top:1px solid ${line};font-size:14px;line-height:1.6;color:${soft}">${e(why)}${unsubscribeUrl ? ` <a class="s" href="${e(unsubscribeUrl)}" style="color:${soft}">Stop these emails</a>` : ""}<br>Made by Krishna Kant Singh in India. Reply to this email to reach him.<br>${links.map(([label, url]) => `<a class="s" href="${e(url)}" style="color:${soft}">${e(label)}</a>`).join(" &nbsp; ")}</td></tr>`)}</td></tr>
</table></td></tr></table>
</body></html>`;
  const text = [title, ...blocks.map(blockText), button && `${button.label}:\n${button.url}`, ...after.map(blockText), "--", why, unsubscribeUrl && `Stop these emails: ${unsubscribeUrl}`, `${BRAND.name}, ${site}`].filter(Boolean).join("\n\n");
  return { html, text };
}
