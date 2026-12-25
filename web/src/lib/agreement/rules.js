// Finds the lines in a rent agreement that can cost a tenant money.
//
// These are plain rules, not AI: the same agreement always gives the same answer, and
// nothing has to leave the browser. Each rule looks at one sentence at a time.
//
// level: "risk"    ask to change it
//        "check"   may be fine, read it closely
//        "missing" the agreement says nothing about it
//        "good"    a line that protects the tenant
import { excerpt, pageAt, sentences, tidy } from "./text.js";

const NUMBERS = { half: 0.5, one: 1, a: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, "twenty one": 21, "twenty-one": 21, thirty: 30, "forty five": 45, "forty-five": 45, sixty: 60, ninety: 90 };
const NUM = `(\\d{1,3}|${Object.keys(NUMBERS).sort((a, b) => b.length - a.length).join("|")})`;
const toNumber = (s) => NUMBERS[s] ?? Number(s);
// "3 (three) months", "three months'", "90 days"
const PERIOD = new RegExp(`\\b${NUM}\\s*(?:\\([^)]{1,20}\\)\\s*)?(?:calendar |working |clear |full |english )*(day|week|month|year)`, "g");
const DAYS = { day: 1, week: 7, month: 30, year: 365 };

function periods(s) {
  // "two months' rent" is an amount, not a length of time.
  const time = [...s.matchAll(PERIOD)].filter((m) => !/^s?['’]?s?\s*(?:(?:of|the|current|monthly)\s+){0,2}(?:rent|licen[cs]e fee)/.test(s.slice(m.index + m[0].length)));
  return time.map((m) => {
    const n = toNumber(m[1]);
    return { at: m.index, days: n * DAYS[m[2]], words: n === 0.5 ? `half a ${m[2]}` : `${n} ${m[2]}${n === 1 ? "" : "s"}` };
  });
}
const nearest = (list, at) => list.reduce((best, x) => (!best || Math.abs(x.at - at) < Math.abs(best.at - at) ? x : best), null);

const MONEY = /(?:rs\.?|inr\.?|₹|rupees)\s*(\d[\d,]*)/g;
const MONTHS_RENT = new RegExp(`\\b${NUM}\\s*(?:\\([^)]{1,20}\\)\\s*)?(?:full )?months?['’]?s?['’]?\\s*(?:(?:of|the|prevalent|prevailing|current|equivalent|monthly|last|paid)\\s+){0,3}rent`, "g");
function amountNear(s, at) {
  const found = [
    ...[...s.matchAll(MONEY)].map((m) => ({ at: m.index, words: `₹${m[1].replace(/,$/, "")}` })),
    ...[...s.matchAll(MONTHS_RENT)].map((m) => {
      const n = toNumber(m[1]);
      return { at: m.index, words: n === 0.5 ? "half a month's rent" : n === 1 ? "one month's rent" : `${n} months' rent` };
    }),
  ];
  const best = nearest(found, at);
  return best && Math.abs(best.at - at) < 130 ? best.words : null;
}

// Who is who. "First party" is usually the owner, but some agreements turn it round.
function people(text) {
  const t = text.toLowerCase();
  const turned = /(?:tenant|lessee|licensee)\W{1,6}(?:(?:or|and|the|as|called)\W+){0,3}(?:first party|party of the first part)/.test(t);
  const [ownerParty, tenantParty] = turned ? ["second", "first"] : ["first", "second"];
  const side = (names, n) => `(?:${names}|${n} party|party (?:of|to) the ${n} part)`;
  return {
    T: side("tenants?|sub-?lessees?|lessees?|licensees?|occupants?", tenantParty),
    L: side("landlords?|landlady|house owners?|owners?|sub-?lessors?|lessors?|licensors?", ownerParty),
  };
}

const TAKE = "(?:deduct\\w*|recover\\w*|adjust\\w*|withh\\w+|retain\\w*|collect\\w*|charg(?:e|ed|ing)|cut|less(?:ing)?|keep|take(?! (?:care|possession|over)))";
const TAKEN = new RegExp(`\\b${TAKE}\\b`);
const NOT_TAKEN = new RegExp(`(?:\\b(?:not|never|without)\\b(?: \\S+){0,3} (?:deduct|recover|adjust|withh|charg|cut)|\\bno\\b(?: \\S+){0,3} (?:charge|cost|amount|deduction)s?\\b)`);
const DUTY = /\b(?:shall|will|must|should|has to|have to|is to|agrees? to|agreed to|liable|responsib\w+|bound|obliged|undertakes?|can)\b/;

// Is the tenant made to pay for this job (painting, cleaning)? "tenant", "owner" or null.
function whoPays(s, job, { T, L }) {
  const J = job.source;
  if (NOT_TAKEN.test(s) && !new RegExp(`\\b${TAKE}\\b(?!.*\\bnot\\b)[^.]*${J}`).test(s.replace(NOT_TAKEN, ""))) return "owner";
  if (new RegExp(`wear\\b[^.]{0,60}${J}|${J}[^.]{0,40}\\b(?:normal|natural|ordinary|reasonable|usual) wear`).test(s) && !TAKEN.test(s)) return "owner";
  // "Owner pays" needs clear words, and nothing in the line that makes the tenant pay.
  // Calling a costly line safe is the worst mistake here, so any doubt becomes a warning.
  const tenantPays = new RegExp(`\\b${T}\\b[^.]{0,60}\\b(?:pay\\w*|bear\\w*|liable|responsib\\w+|(?:re)?paint|clean|own (?:cost|expense)s?)\\b`).test(s) && !new RegExp(`\\b${T}\\b[^.]{0,20}\\bnot\\b`).test(s);
  if (!TAKEN.test(s) && !tenantPays) {
    const does = `(?:shall|will|agrees? to|must|has to|is to|undertakes? to)(?! (?:refund|return|repay|not|be entitled|have the right|get back))`;
    if (new RegExp(`\\b${L} ${does}(?: \\S+){0,8} \\S*${J}`).test(s)) return "owner";
    if (new RegExp(`${J}[^.]{0,80}\\b(?:borne|paid|done|met|carried out|arranged|undertaken)(?: \\w+){0,2} by (?:the )?(?:said )?${L}\\b`).test(s)) return "owner";
    if (new RegExp(`${J}[^.]{0,60}\\b(?:cost|responsibility|expense)s? of (?:the )?${L}\\b`).test(s)) return "owner";
  }
  // "shall not paint the walls without permission" is about changes, not money.
  if (new RegExp(`\\bnot\\b[^.]{0,120}${J}`).test(s) && !TAKEN.test(s) && !/\b(?:charges?|costs?|expenses?)\b/.test(s)) return null;
  if (/\b(?:charges?|costs?|expenses?|expenditure|amount|rent|rs|₹|deposit|advance)\b/.test(s) && (TAKEN.test(s) || /\b(?:pay\w*|paid|bear|borne|towards?|liable|responsib\w+|agree\w*)\b/.test(s))) return "tenant";
  if (new RegExp(`\\b${T}\\b`).test(s) && (DUTY.test(s) || new RegExp(`\\b${T} to \\S*${J}`).test(s))) return "tenant";
  // "return it in the same freshly painted condition"
  if (/\b(?:hand|return|vacat|deliver|restor)\w*\b/.test(s) && /\b(?:same|fresh\w*|new\w*|good)\b/.test(s) && DUTY.test(s)) return "tenant";
  return null;
}

const PAINT = /(?:p[ao][il1]nt\w*|repaint\w*|white[\s-]?wash\w*|distemper\w*|colou?r[\s-]?wash\w*)/;
const CLEAN = /(?:deep[\s-]?clean\w*|clean\w*)/;
const DEPOSIT = /\b(?:deposit|advance|security amount|security money)/;
const LEAVING = /\b(?:vacat|leav|terminat|hand\w* over|handing|surrender|expiry|expiration|quit|deliver|possession)/;

// Looks through every sentence and keeps the first (or best) match.
function scan(ctx, test) {
  let best = null;
  for (const line of ctx.lines) {
    const hit = test(line.s, line);
    if (hit && (!best || (hit.weight ?? 1) > (best.weight ?? 1))) best = { ...hit, line };
  }
  return best;
}

const RULES = [
  function painting(ctx) {
    const hit = scan(ctx, (s) => {
      const m = PAINT.exec(s);
      const who = m && whoPays(s, PAINT, ctx.who);
      if (!who) return null;
      return { who, at: m.index, clean: CLEAN.test(s), amount: amountNear(s, m.index), weight: who === "tenant" ? 2 : 1 };
    });
    if (!hit) return null;
    if (hit.who === "owner") {
      return { id: "painting", level: "good", hit, title: "Painting is the owner's cost", why: "This line protects you if painting is cut from your deposit later. Keep a copy." };
    }
    const what = hit.clean ? "painting and cleaning" : "painting";
    return {
      id: "painting", level: "risk", hit, covers: hit.clean ? ["cleaning"] : [],
      title: hit.amount ? `You pay for ${what}: ${hit.amount}` : `You pay for ${what}, and no limit is written`,
      why: "Faded paint is usually seen as normal ageing, which is the owner's cost. A line like this, once signed, can beat even good photos.",
      ask: `Please remove the ${what} charge. I will pay only for marks beyond normal use, at the amount on a bill.`,
      signed: `For ${what}, can we agree that I pay only the amount on a real bill, and that you share a quote before the work starts?`,
    };
  },

  function cleaning(ctx) {
    const hit = scan(ctx, (s) => {
      const m = CLEAN.exec(s);
      if (!m || !(DEPOSIT.test(s) || LEAVING.test(s)) || !/\b(?:charges?|costs?|expenses?|amount|deduct\w*)\b/.test(s)) return null;
      return whoPays(s, CLEAN, ctx.who) === "tenant" ? { at: m.index, amount: amountNear(s, m.index) } : null;
    });
    return hit && {
      id: "cleaning", level: "check", hit,
      title: hit.amount ? `A cleaning charge: ${hit.amount}` : "A cleaning charge with no limit written",
      why: "If you hand the home back clean, there may be nothing to charge for.",
      ask: "Please add that no cleaning charge applies if I hand the home back clean.",
      signed: "If I hand the home back clean, can we agree that there is no cleaning charge?",
    };
  },

  function forfeit(ctx) {
    const hit = scan(ctx, (s) => {
      if (!DEPOSIT.test(s) || /\b(?:brokerage|token)\b/.test(s)) return null;
      const m = /\bforfeit\w*|\bnon[\s-]?refundable\b|\bnot (?:be )?(?:refund\w*|return\w*)/.exec(s);
      if (!m || /\bnot (?:be )?(?:entitled to )?forfeit/.test(s)) return null;
      // "If the landlord does not refund the deposit…" is about the landlord failing, not about losing it.
      if (new RegExp(`\\b${ctx.who.L}\\b[^.]{0,40}\\b(?:does|do|did|has|fails?)\\b`).test(s.slice(0, m.index))) return null;
      return { at: m.index };
    });
    return hit && {
      id: "forfeit", level: "risk", hit, title: "You could lose the whole deposit",
      why: "A cut should match a real loss. This line lets the full amount go for one reason.",
      ask: "Please change this so that only actual unpaid dues or repair costs are cut, and the rest is refunded.",
      signed: "Can we agree that only actual unpaid dues or repair costs are cut, and the rest is refunded?",
    };
  },

  function ownerDecides(ctx) {
    const hit = scan(ctx, (s) => {
      const m = new RegExp(`(?:sole|absolute|own) discretion|deems? (?:fit|proper|necessary)|deemed (?:fit|proper|necessary)|(?:decided|determined|assessed|estimated|fixed|quoted) (?:solely )?by (?:the )?${ctx.who.L}|(?:decision|assessment|estimate) of (?:the )?${ctx.who.L}[^.]{0,40}(?:final|binding)`).exec(s);
      return m && /\b(?:deposit|advance|deduct\w*|damages?|charges?|costs?|repairs?)\b/.test(s) ? { at: m.index } : null;
    });
    return hit && {
      id: "ownerDecides", level: "risk", hit, title: "The owner alone decides the cut",
      why: "Without bills or a shared list, you have nothing to check the amount against.",
      ask: "Please add that every deduction comes with a bill, and that we both check the home together on the last day.",
      signed: "Can we agree that every deduction comes with a bill, and that we check the home together on the last day?",
    };
  },

  function nextTenant(ctx) {
    const hit = scan(ctx, (s) => {
      const m = /\b(?:new|next|another|incoming|fresh|subsequent) (?:tenant|lessee|licensee|occupant)/.exec(s);
      return m && DEPOSIT.test(s) && /\b(?:refund|return|repa|paid|pay|settle)/.test(s) ? { at: m.index } : null;
    });
    return hit && {
      id: "nextTenant", level: "risk", hit, title: "Your refund waits for the next tenant",
      why: "Nobody knows when that will be. Your refund should not depend on it.",
      ask: "Please refund the deposit on a fixed date, whether or not a new tenant has moved in.",
      signed: "Can we fix a refund date that does not depend on finding a new tenant?",
    };
  },

  function refundTime(ctx) {
    const hit = scan(ctx, (s) => {
      const back = /\b(?:refund\w*|return\w*|repa(?:y|id)\w*|pa(?:y|id) back|given back|give back)\b/.exec(s);
      if (!back || !DEPOSIT.test(s) || /\bnon[\s-]?refundable\b|\bnot (?:be )?refund/.test(s)) return null;
      const time = nearest(periods(s).filter((p) => /\b(?:within|after|in|upto|up to|maximum|exceed\w*|before)\b(?: \S+){0,5} ?$/.test(s.slice(0, p.at)) && !/^[^.]{0,30}\bnotice\b/.test(s.slice(p.at))), back.index);
      if (time) return { at: time.at, days: time.days, words: time.words, weight: 3 };
      const same = /\b(?:at the time of|on the (?:day|date) of|simultaneous\w*|immediately|same day|at the end of|on|upon|against|when)\b[^.]{0,70}\b(?:vacat|hand|surrender|expiry|expiration|terminat|deliver|possession)/.exec(s);
      return same ? { at: same.index, days: 0, weight: 2 } : { at: back.index, days: null, weight: 1 };
    });
    if (!hit || hit.days === null) {
      return {
        id: "refundTime", level: "missing", title: "No refund date",
        why: "Without a date, a refund can be “next week” for months.",
        ask: "Please add that the deposit is refunded within 15 days of handing back the keys, with a written list of any cuts.",
        signed: "Can we agree on a refund date, such as within 15 days of handing back the keys?",
      };
    }
    if (hit.days > 31) {
      return {
        id: "refundTime", level: "risk", hit, title: `A long wait for the refund: ${hit.words}`,
        why: "You may need this money for your next home's deposit.",
        ask: "Please change the refund time to 15 days after I hand back the keys, with a written list of any cuts.",
        signed: "Could the refund come sooner, such as within 15 days of handing back the keys?",
      };
    }
    return { id: "refundTime", level: "good", hit, title: hit.days ? `Refund within ${hit.words}` : "Refund when you move out", why: "There is a clear time for the refund. On the last day, ask for it by bank transfer or UPI, so there is a record." };
  },

  function lockIn(ctx) {
    const hit = scan(ctx, (s) => {
      const named = /\block(?:ed)?[\s-]*in\b|\bminimum (?:period|stay)\b/.exec(s);
      const early = /\b(?:before|prior to|earlier than|within)\b[^.]{0,80}\b(?:months?|completion|expiry|period|term)\b/.exec(s);
      const cost = /\b(?:pay|paid|deduct\w*|forfeit\w*|liable|penalty|compensat\w*|adjust\w*)\b/.test(s);
      if (named && /\b(?:no|without any|nil)\b[^.]{0,15}\block/.test(s)) return null;
      if (!named && !(early && cost && /\b(?:vacat|leav|terminat|quit)/.test(s) && !/\bnotice\b/.test(s))) return null;
      const at = (named || early).index;
      return { at, cost, time: nearest(periods(s), at), weight: (named ? 2 : 1) + (cost ? 2 : 0) };
    });
    if (!hit) return null;
    // "Lock-in is 6 months. If the tenant leaves…": the length may be in the line before.
    hit.time ??= scan(ctx, (s) => { const m = /\block(?:ed)?[\s-]*in\b/.exec(s); const t = m && nearest(periods(s), m.index); return t && { at: m.index, ...t }; });
    const time = hit.time ? ` (${hit.time.words})` : "";
    return {
      id: "lockIn", level: hit.cost ? "risk" : "check", hit,
      title: hit.cost ? `Leaving early costs you money${time}` : `You can't leave early${time}`,
      why: "If your job or family needs change, this is what it costs. Check that the same rule binds the owner.",
      ask: "Please limit the cost of leaving early to one month's rent, and apply the same rule to both of us.",
      signed: "If I ever need to leave early and help you find a new tenant, can we agree on a lower charge?",
    };
  },

  function notice(ctx) {
    const hit = scan(ctx, (s) => {
      const m = /\bnotice\b/.exec(s);
      if (!m) return null;
      const without = new RegExp(`\\bwithout (?:any |giving |prior |further |previous )*notice`).exec(s);
      if (without && new RegExp(`\\b${ctx.who.L}\\b`).test(s) && /\b(?:evict|terminat|vacat|cancel|enter|remove|possession|lock)/.test(s) && !/\bnot\b[^.]{0,40}\bwithout\b/.test(s)) return { at: without.index, none: true, weight: 4 };
      if (!/\b(?:vacat|terminat|leav|either|cancel|quit|both)/.test(s)) return null;
      const time = nearest(periods(s), m.index);
      return { at: m.index, time, weight: time ? 1 + time.days / 1000 : 0.5 };
    });
    if (!hit) {
      return { id: "notice", level: "missing", title: "No notice period", why: "Without one, either side can end things suddenly.", ask: "Please add one month's written notice, the same for both of us.", signed: "Can we agree on one month's written notice for both of us?" };
    }
    if (hit.none) {
      return { id: "notice", level: "risk", hit, title: "The owner can act without notice", why: "You could be asked to leave, or find someone in your home, without warning.", ask: "Please change this to one month's written notice, the same for both of us.", signed: "Can we agree on written notice for both of us?" };
    }
    if (hit.time?.days >= 75) {
      return { id: "notice", level: "check", hit, title: `A long notice period: ${hit.time.words}`, why: "You pay rent for this time after you decide to leave. One or two months is more common.", ask: "Please reduce the notice period to one month for both of us.", signed: "Could we reduce the notice period to one month for both of us?" };
    }
    return null;
  },

  function rentRise(ctx) {
    const hit = scan(ctx, (s) => {
      if (!/\brent\b/.test(s) || !/\b(?:increas|enhanc|escalat|hik|rais|revis)/.test(s)) return null;
      const m = [...s.matchAll(/(\d{1,2}(?:\.\d+)?)\s*(?:%|per ?cent|percentage)/g)].sort((a, b) => b[1] - a[1])[0];
      return m && Number(m[1]) > 10 ? { at: m.index, percent: m[1] } : null;
    });
    return hit && { id: "rentRise", level: "check", hit, title: `Rent goes up by ${hit.percent}%`, why: "Many agreements use 5% to 10% a year.", ask: "Please keep the yearly rent increase to 5%.", signed: "Can we talk about a smaller rent increase at renewal?" };
  },

  function repairs(ctx) {
    const { T, L } = ctx.who;
    const hit = scan(ctx, (s) => {
      const m = /\b(?:structural|major|all|every|any)\b(?: \S+){0,5} \S*repairs?\b/.exec(s);
      if (!m || !new RegExp(`\\b${T}\\b`).test(s) || !DUTY.test(s)) return null;
      if (new RegExp(`\\b${L} (?:shall|will|agrees? to|must|is)(?! (?:deduct|recover|not))|by (?:the )?${L}\\b`).test(s)) return null;
      if (new RegExp(`\\bnot\\b[^.]{0,60}repair`).test(s)) return null;
      return { at: m.index };
    });
    return hit && { id: "repairs", level: "check", hit, title: "You may have to pay for every repair", why: "Old pipes, wiring and leaks are usually the owner's cost. Small daily repairs are usually yours.", ask: "Please add that I pay only for small daily repairs and for damage I cause. Pipes, wiring, leaks and walls stay with the owner.", signed: "Can we agree that old pipes, wiring, leaks and wall repairs stay with you, unless I cause the damage?" };
  },

  function lateFee(ctx) {
    const hit = scan(ctx, (s) => {
      const m = /\b(?:per day|a day|each day|every day|double|twice|two times)\b/.exec(s);
      return m && /\brent\b/.test(s) && /\b(?:penalty|fine|late|delay\w*|damages|overstay\w*|default|fail\w*|charge[sd]?|liable|holding)\b/.test(s) ? { at: m.index, amount: amountNear(s, m.index) } : null;
    });
    return hit && { id: "lateFee", level: "check", hit, title: "A penalty that grows every day", why: "A few late days can become a large cut from your deposit.", ask: "Please add 5 extra days before any late fee, and a fixed limit on it.", signed: "Can we agree on 5 extra days before any late fee applies?" };
  },

  function wear(ctx) {
    const hit = scan(ctx, (s) => {
      const m = /\bwear\s*(?:and|&|n)?\s*tear\b/.exec(s);
      return m ? { at: m.index } : null;
    });
    return hit
      ? { id: "wear", level: "good", hit, title: "Normal wear and tear is written down", why: "This line helps you when old paint, small scuffs or ageing fittings are blamed on you." }
      : { id: "wear", level: "missing", title: "Nothing about normal wear and tear", why: "Then old paint and small scuffs can be called damage.", ask: "Please add that normal wear and tear, including faded paint and small nail holes, is not deducted.", signed: "Can we agree that normal wear and tear, including faded paint and small nail holes, is not deducted?" };
  },

  function list(ctx) {
    const hit = scan(ctx, (s) => {
      const m = /\binventory\b|\bannexure\b|\blist of (?:the )?(?:\w+ )?(?:fittings|fixtures|furniture|items)|\bphotographs?\b/.exec(s);
      return m ? { at: m.index } : null;
    });
    return hit ? null : { id: "list", level: "missing", title: "No list of what is in the home", why: "On the last day, nobody can prove what was there or already broken.", ask: "Please attach a signed list of the fittings and their condition, with dated photos.", signed: "Can we both sign a list of the fittings and their condition, with dated photos?" };
  },
];

const ORDER = { risk: 0, check: 1, missing: 2, good: 3 };
const WORDS = ["tenant", "lessee", "licensee", "landlord", "lessor", "licensor", "owner", "rent", "deposit", "premises", "vacat", "agreement", "lease", "advance", "tenancy"];

// pages: the raw text of each page. Returns the clean text and what we found in it.
export function checkAgreement(pages) {
  const { text, starts } = tidy(pages);
  const lower = text.toLowerCase();
  // Search in a lower-case copy. Photos are often read with "vv" for "w".
  const lines = sentences(text).map((l) => ({ ...l, s: text.slice(l.start, l.end).toLowerCase().replace(/vv/g, "w") }));
  const hindi = (text.match(/[\u0900-\u097f]/g) || []).length > text.length * 0.2;
  const known = WORDS.filter((w) => lower.includes(w)).length;
  const problem = hindi ? "hindi" : text.length < 200 ? "short" : known < 4 ? "other" : null;
  if (problem) return { text, starts, problem, findings: [] };

  const ctx = { lines, who: people(text) };
  const covered = new Set();
  const findings = [];
  for (const rule of RULES) {
    const f = rule(ctx);
    if (!f || covered.has(f.id)) continue;
    f.covers?.forEach((id) => covered.add(id));
    const { hit, covers: _covers, ...rest } = f;
    if (hit) {
      const { start, end } = hit.line;
      Object.assign(rest, { start, end, page: pageAt(starts, start + hit.at), quote: excerpt(text, start, end, start + hit.at) });
    }
    findings.push(rest);
  }
  findings.sort((a, b) => ORDER[a.level] - ORDER[b.level]);
  return { text, starts, problem: null, findings };
}
