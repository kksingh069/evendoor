// Every word on the landlord's page, in English and Hindi, and the WhatsApp messages that bring them there.
// The Hindi avoids "he" and "she" forms: we don't know who is reading.
import { CHECKS, ROOMS } from "./checklist.js";

const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
const dates = (locale) => {
  const day = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric" });
  const clock = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit" });
  return { day: (d) => day.format(new Date(d)), time: (d) => `${day.format(new Date(d))}, ${clock.format(new Date(d))}` };
};

const ROOM_HI = { "Keys and meters": "चाबियाँ और मीटर", Hall: "हॉल", Bedroom: "बेडरूम", Kitchen: "रसोई", Bathroom: "बाथरूम", Balcony: "बालकनी", "Other room": "दूसरा कमरा", Room: "कमरा" };
const CHECK_HI = {
  walls: "दीवारें और पेंट", floor: "फ़र्श", ceiling: "छत और पंखा", damp: "सीलन की जाँच", doors: "दरवाज़े और खिड़कियाँ", power: "स्विच और लाइट",
  things: "मकान मालिक का सामान", sink: "सिंक और नल", counter: "काउंटर और अलमारियाँ", toilet: "टॉयलेट, शावर और गीज़र", tiles: "टाइल और फ़र्श",
  wetdamp: "सीलन की जाँच", rail: "बालकनी", electric: "बिजली का मीटर", gaswater: "पानी या गैस का मीटर", keys: "चाबियाँ और मुख्य दरवाज़ा",
};
const KIND_HI = {
  Marks: "निशान", Holes: "छेद", Crack: "दरार", "Peeling paint": "पेंट उखड़ रहा है", "Cracked tile": "टूटी टाइल", Scratches: "खरोंचें", Stain: "दाग़", "Loose tile": "ढीली टाइल",
  "Water stain": "पानी का दाग़", "Fan not working": "पंखा नहीं चलता", "Fan noisy": "पंखा आवाज़ करता है", "Damp patch": "सीलन का धब्बा", "Bubbling paint": "पेंट फूल रहा है", "Black mould": "काली फफूंद", "Musty smell": "सीलन की बदबू",
  "Lock not working": "ताला काम नहीं करता", "Does not close": "बंद नहीं होता", "Cracked glass": "काँच में दरार", "Torn net": "जाली फटी है", "Not working": "काम नहीं करता", "Broken cover": "कवर टूटा है", Loose: "ढीला है", "Bulb missing": "बल्ब नहीं है",
  Dent: "पिचका हुआ है", "Broken handle": "हैंडल टूटा है", "Missing part": "एक हिस्सा नहीं है", Leak: "पानी टपकता है", "Slow drain": "पानी धीरे निकलता है", Rust: "ज़ंग", "Loose tap": "नल ढीला है",
  "Burn mark": "जलने का निशान", "Broken hinge": "कब्ज़ा टूटा है", Chipped: "किनारा टूटा है", "Flush not working": "फ़्लश नहीं चलता", "No hot water": "गर्म पानी नहीं आता", Cracked: "दरार है", "Blocked drain": "नाली बंद है", "Ceiling drips": "छत टपकती है",
  "Loose railing": "रेलिंग ढीली है", "Unpaid old bill": "पुराना बिल बाकी है", "Hard to read": "पढ़ना मुश्किल है", "Key missing": "चाबी नहीं है", "Door damaged": "दरवाज़ा ख़राब है",
};
// "Bedroom 1" is ours and gets translated. A name the tenant made up stays as it is.
export const roomInHindi = (name) => name.replace(/^(.+?)( \d+)?$/, (all, base, n = "") => (ROOM_HI[base] ? ROOM_HI[base] + n : all));

const ERROR_HI = {
  no_link: "यह लिंक पूरा नहीं है। कृपया इसे उसी मैसेज से फिर खोलें।", link_off: "यह लिंक बंद कर दिया गया है। कृपया किराएदार से नया लिंक माँगें।", link_old: "यह लिंक बहुत पुराना है। कृपया किराएदार से नया लिंक माँगें।",
  own_link: "यह आपकी अपनी रिपोर्ट है। इसका जवाब सिर्फ़ मकान मालिक दे सकते हैं।", too_many_photos: "इस लिंक से बहुत सारी फ़ोटो भेजी जा चुकी हैं। कृपया बिना नई फ़ोटो के जवाब दें।", storage_full: "अभी हम और फ़ोटो नहीं ले सकते। कृपया बिना फ़ोटो के जवाब दें।",
  changed: "फ़ोटो रास्ते में बदल गई। कृपया फिर भेजें।", daily_limit: "आज की सीमा पूरी हो गई है। कृपया कल फिर कोशिश करें।", mail_off: "ईमेल अभी चालू नहीं है।", mail_failed: "ईमेल नहीं जा सका। कृपया कुछ मिनट बाद फिर कोशिश करें।",
  code_over: "यह कोड अब काम नहीं करता। कृपया नया कोड मँगाएँ।", wrong_code: "यह वह कोड नहीं है जो हमने भेजा था। कृपया देखकर फिर लिखें।",
};

const en = {
  ...dates("en-IN"), lang: "en", stop: ". ", other: "हिंदी में पढ़ें",
  room: (r) => r.name, check: (id) => CHECKS[id]?.name ?? id, kind: (k) => k,
  error: (err) => err.message,
  tenant: "Your tenant", theTenant: "The tenant",
  noNet: "No internet", noOpen: "This link doesn't open", noNetHelp: "Please check your connection and open the link again.", again: "Try again",
  own: "This is your own link.", ownHelp: "You see what your landlord sees. Only they can answer.",
  intro: (d, who, when) => `${d.owner ? `Hello ${d.owner}. ` : ""}${who} photographed this home ${d.kind === "later" ? `as it was on ${when}` : `when moving in, ${when}`}. Please look at it and say if you agree.`,
  problems: (n) => (n ? `${many(n, "problem")} already there` : "No problems were marked"),
  every: "Every room", photos: (n) => many(n, "photo"),
  pdf: "Save the full report as a PDF", pdfBusy: "Getting the PDF", dated: (when) => `Dated ${when}. It can't be changed after that without anyone noticing.`, pdfFailed: "The PDF did not arrive. Please try again.",
  fine: "Fine", problem: "Marked as a problem", photoOnly: "Photo only",
  openPhoto: "Open photo", close: "Close", photoGone: "This photo is not available. It may still be in the PDF.", loading: "Loading",
  taken: (when) => `Taken ${when}`, gallery: "Chosen from the gallery",
  ask: "Do you agree?",
  means: (later) => `Agreeing means: yes, this is how the home looked${later ? " on that day" : " when the tenant moved in"}. It doesn't change your rent agreement, and it doesn't promise anything about the deposit.`,
  yourAnswer: "Your answer", agree: "I agree", disagree: "I don't agree",
  what: "What is not right?", differently: "What do you see differently?",
  yours: "Your own photos (optional)", yoursHelp: (n) => `Add up to ${n} photos that show it, for example from before the tenant moved in.`, add: "Add photos", reading: "Opening the photos", remove: (n) => `Remove photo ${n}`, badPhoto: "One photo can't be opened here. Please choose a JPG or PNG photo.", tooMany: (n) => `You can add ${n} photos.`, yourPhoto: (n) => `Your photo ${n}`,
  name: "Your full name", once: (who) => `Your answer is saved with this name and the time. ${who} will see it. You can answer only once.`,
  sending: "Sending", sendingPhoto: (n, of) => `Sending photo ${n} of ${of}`, sendAgree: "Yes, I agree", sendNo: "Send my answer",
  needReason: "Please choose what is wrong, or write it.", needName: "Please write your name.", notSent: "No internet. Your answer is not sent yet, please try again.",
  agreed: "Agreed", notAgreed: "Not agreed", saidYes: (n) => `${n} agreed`, saidNo: (n) => `${n} did not agree`, answered: (when) => `Answered ${when}. This answer can't be changed.`,
  added: "Photos added with this answer", talk: "Please talk with the tenant now, while both of you remember the day.",
  sent: (to) => `Sent to ${to}.`, spam: "If you don't see it, look in Spam.", badEmail: "Please check this email address.", noNetTry: "No internet. Please try again.",
  copyAgain: "Email another copy", copy: (pdf) => `Email me a copy${pdf ? " with the PDF" : ""} (optional)`, code: (to) => `Type the 6 numbers we sent to ${to}`, wait: "Please wait", sendCode: "Send me a code", confirm: "Confirm and send",
};

const hi = {
  ...dates("hi-IN"), lang: "hi", stop: "। ", other: "Read in English",
  room: (r) => roomInHindi(r.name), check: (id) => CHECK_HI[id] ?? CHECKS[id]?.name ?? id, kind: (k) => KIND_HI[k] ?? k,
  error: (err) => ERROR_HI[err.code] ?? "कुछ गड़बड़ हुई। कृपया फिर कोशिश करें।",
  tenant: "आपके किराएदार", theTenant: "किराएदार",
  noNet: "इंटरनेट नहीं है", noOpen: "यह लिंक नहीं खुल रहा", noNetHelp: "कृपया अपना इंटरनेट देखें और लिंक फिर खोलें।", again: "फिर कोशिश करें",
  own: "यह आपका अपना लिंक है।", ownHelp: "मकान मालिक को यही दिखता है। जवाब सिर्फ़ वही दे सकते हैं।",
  intro: (d, who, when) => `${d.owner ? `नमस्ते ${d.owner}। ` : ""}${who} ने इस घर की फ़ोटो ली हैं, ${d.kind === "later" ? `जैसा यह ${when} को था` : `घर में आते समय, ${when} को`}। कृपया इन्हें देखें और बताएँ कि आप सहमत हैं या नहीं।`,
  problems: (n) => (n ? `पहले से मौजूद ${n} ${n === 1 ? "कमी" : "कमियाँ"}` : "कोई कमी नहीं बताई गई"),
  every: "हर कमरा", photos: (n) => `${n} फ़ोटो`,
  pdf: "पूरी रिपोर्ट PDF में सेव करें", pdfBusy: "PDF आ रही है", dated: (when) => `तारीख़: ${when}। इसके बाद कोई बदलाव हो तो पता चल जाएगा।`, pdfFailed: "PDF नहीं आई। कृपया फिर कोशिश करें।",
  fine: "ठीक है", problem: "कमी बताई गई है", photoOnly: "सिर्फ़ फ़ोटो",
  openPhoto: "फ़ोटो खोलें", close: "बंद करें", photoGone: "यह फ़ोटो उपलब्ध नहीं है। शायद PDF में हो।", loading: "खुल रही है",
  taken: (when) => `फ़ोटो का समय: ${when}`, gallery: "गैलरी से चुनी गई",
  ask: "क्या आप सहमत हैं?",
  means: (later) => `सहमत होने का मतलब है: हाँ, ${later ? "उस दिन" : "किराएदार के आने पर"} घर ऐसा ही था। इससे आपका किराया समझौता नहीं बदलता, और डिपॉज़िट के बारे में कोई वादा नहीं होता।`,
  yourAnswer: "आपका जवाब", agree: "मैं सहमत हूँ", disagree: "मैं सहमत नहीं हूँ",
  what: "क्या सही नहीं है?", differently: "आपके हिसाब से क्या अलग है?",
  yours: "आपकी अपनी फ़ोटो (ज़रूरी नहीं)", yoursHelp: (n) => `ऐसी ${n} फ़ोटो तक जोड़ें जिनमें यह दिखता हो, जैसे किराएदार के आने से पहले की।`, add: "फ़ोटो जोड़ें", reading: "फ़ोटो खुल रही हैं", remove: (n) => `फ़ोटो ${n} हटाएँ`, badPhoto: "एक फ़ोटो यहाँ नहीं खुल रही। कृपया JPG या PNG फ़ोटो चुनें।", tooMany: (n) => `आप ${n} फ़ोटो जोड़ सकते हैं।`, yourPhoto: (n) => `आपकी फ़ोटो ${n}`,
  name: "आपका पूरा नाम", once: (who) => `आपका जवाब इस नाम और समय के साथ सेव होगा। ${who} को यह दिखेगा। जवाब सिर्फ़ एक बार दिया जा सकता है।`,
  sending: "भेजा जा रहा है", sendingPhoto: (n, of) => `${of} में से फ़ोटो ${n} जा रही है`, sendAgree: "हाँ, मैं सहमत हूँ", sendNo: "मेरा जवाब भेजें",
  needReason: "कृपया चुनें कि क्या सही नहीं है, या लिखें।", needName: "कृपया अपना नाम लिखें।", notSent: "इंटरनेट नहीं है। आपका जवाब अभी नहीं गया, कृपया फिर कोशिश करें।",
  agreed: "सहमत", notAgreed: "असहमत", saidYes: (n) => `${n} सहमत हैं`, saidNo: (n) => `${n} सहमत नहीं हैं`, answered: (when) => `जवाब का समय: ${when}। यह जवाब बदला नहीं जा सकता।`,
  added: "इस जवाब के साथ जोड़ी गई फ़ोटो", talk: "कृपया किराएदार से अभी बात करें, जब तक दोनों को वह दिन याद है।",
  sent: (to) => `${to} पर भेज दिया।`, spam: "न दिखे तो Spam में देखें।", badEmail: "कृपया यह ईमेल पता फिर देखें।", noNetTry: "इंटरनेट नहीं है। कृपया फिर कोशिश करें।",
  copyAgain: "एक और कॉपी ईमेल करें", copy: (pdf) => `मुझे ${pdf ? "PDF के साथ " : ""}कॉपी ईमेल करें (ज़रूरी नहीं)`, code: (to) => `${to} पर भेजे गए 6 अंक लिखें`, wait: "कृपया रुकें", sendCode: "मुझे कोड भेजें", confirm: "पक्का करें और भेजें",
};

export const WORDS = { en, hi };
export const itemIn = (t, rooms, item) => {
  const [room, check] = item.split("/");
  const r = rooms.find((x) => x.id === room);
  return `${r ? t.room(r) : t.room(ROOMS.other)}, ${t.lang === "en" ? t.check(check).toLowerCase() : t.check(check)}`;
};

// ---- the messages the tenant sends ----
export const landlordLink = (origin, a, hindi, page = "agree") => `${origin}/${page}${hindi ? "?hi" : ""}#${a.code}`;
export function landlordMessage(home, link, { hindi = false, reminder = false } = {}) {
  const later = home.kind === "later";
  if (hindi) {
    const hello = home.owner ? `नमस्ते ${home.owner}` : "नमस्ते";
    return reminder
      ? `${hello}, ${home.name} की फ़ोटो रिपोर्ट के बारे में याद दिलाना था। कृपया देखकर बताएँ कि आप सहमत हैं या नहीं। 2 मिनट लगेंगे:\n${link}\n\nकुछ सही न लगे तो आप वहीं लिख सकते हैं और अपनी फ़ोटो भी जोड़ सकते हैं।`
      : `${hello}, मैंने ${home.name} की फ़ोटो ली हैं, ${later ? "जैसा घर अभी है" : "घर में आते समय"}। कृपया इन्हें देखें और बताएँ कि आप सहमत हैं या नहीं। 2 मिनट लगेंगे, कोई अकाउंट नहीं चाहिए:\n${link}\n\nयह लिंक निजी है, कृपया इसे आगे न भेजें।`;
  }
  const hello = home.owner ? `Hello ${home.owner}` : "Hello";
  return reminder
    ? `${hello}, a small reminder about the photo report of ${home.name}. Please have a look and tell me if you agree. It takes 2 minutes:\n${link}\n\nIf something looks wrong, you can write it there and add your own photos.`
    : `${hello}, I photographed ${home.name} ${later ? "as it is now" : "when I moved in"}. Please look at the photos and tell me if you agree. It takes 2 minutes and needs no account:\n${link}\n\nThis link is private, so please don't forward it.`;
}
