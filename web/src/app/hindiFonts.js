import localFont from "next/font/local";

// Hindi letters only (Next wants the range written out twice). `unicode-range` means a phone fetches them only when Hindi is on the page.
const head = localFont({ src: "../fonts/rozha-one-hindi.woff2", variable: "--font-hindi-head", weight: "400", preload: false, adjustFontFallback: false, declarations: [{ prop: "unicode-range", value: "U+0900-097F, U+1CD0-1CFA, U+200C-200D, U+20B9, U+25CC, U+A8E0-A8FF" }] });
const body = localFont({
  src: [{ path: "../fonts/mukta-hindi-regular.woff2", weight: "400" }, { path: "../fonts/mukta-hindi-bold.woff2", weight: "600 800" }],
  variable: "--font-hindi-body", preload: false, adjustFontFallback: false, declarations: [{ prop: "unicode-range", value: "U+0900-097F, U+1CD0-1CFA, U+200C-200D, U+20B9, U+25CC, U+A8E0-A8FF" }],
});

// For the element around a page that can show Hindi.
export const hindi = `hindi ${head.variable} ${body.variable}`;
