import localFont from "next/font/local";
import Landlord from "@/components/landlord/Landlord";
import { Brand } from "@/components/Brand";

// Hindi letters only (Next wants the range written out twice). `unicode-range` means a phone fetches them only when Hindi is on the page.
const head = localFont({ src: "../../fonts/rozha-one-hindi.woff2", variable: "--font-hindi-head", weight: "400", preload: false, adjustFontFallback: false, declarations: [{ prop: "unicode-range", value: "U+0900-097F, U+1CD0-1CFA, U+200C-200D, U+20B9, U+25CC, U+A8E0-A8FF" }] });
const body = localFont({
  src: [{ path: "../../fonts/mukta-hindi-regular.woff2", weight: "400" }, { path: "../../fonts/mukta-hindi-bold.woff2", weight: "600 800" }],
  variable: "--font-hindi-body", preload: false, adjustFontFallback: false, declarations: [{ prop: "unicode-range", value: "U+0900-097F, U+1CD0-1CFA, U+200C-200D, U+20B9, U+25CC, U+A8E0-A8FF" }],
});

// WhatsApp shows this title and text under the link. It never gets the private part after #.
const about = { title: "Please check this home report | घर की रिपोर्ट देखें", description: "Your tenant photographed the home. Look at the photos and say if you agree. No account needed." };
export const metadata = { ...about, openGraph: about, robots: { index: false }, referrer: "no-referrer" };

export default function AgreePage() {
  return (
    <div className={`sheet hindi ${head.variable} ${body.variable}`} data-scene="wood">
      <header className="bar"><Brand /></header>
      <Landlord />
    </div>
  );
}
