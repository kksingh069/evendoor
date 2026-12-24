import localFont from "next/font/local";
import "./globals.css";

// Anek and Mukta, both by Ek Type (Mumbai), open licence. The "ext" files hold the ₹ sign.
const anek = localFont({
  src: "../fonts/anek-latin.woff2",
  variable: "--font-anek",
  weight: "100 800",
  declarations: [{ prop: "font-stretch", value: "75% 125%" }],
});
const anekExt = localFont({
  src: "../fonts/anek-latin-ext.woff2",
  variable: "--font-anek-ext",
  weight: "100 800",
  declarations: [{ prop: "font-stretch", value: "75% 125%" }],
  adjustFontFallback: false,
});
const mukta = localFont({
  src: [
    { path: "../fonts/mukta-latin-400-normal.woff2", weight: "400" },
    { path: "../fonts/mukta-latin-600-normal.woff2", weight: "600" },
  ],
  variable: "--font-mukta",
});
const muktaExt = localFont({
  src: [
    { path: "../fonts/mukta-latin-ext-400-normal.woff2", weight: "400" },
    { path: "../fonts/mukta-latin-ext-600-normal.woff2", weight: "600" },
  ],
  variable: "--font-mukta-ext",
  adjustFontFallback: false,
  preload: false,
});

export const metadata = {
  title: { default: "Evendoor: get your rent deposit back, fairly", template: "%s | Evendoor" },
  description: "Real rent deposit stories from Delhi-NCR and Bengaluru: how much comes back, how long it takes, and why money is cut.",
};
export const viewport = { themeColor: "#2a1b55" };

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${anek.variable} ${anekExt.variable} ${mukta.variable} ${muktaExt.variable}`}>
      {/* suppressHydrationWarning: browser extensions add attributes to <body> */}
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
