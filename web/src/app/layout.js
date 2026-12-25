import localFont from "next/font/local";
import "./globals.css";

// Rozha One for headlines and Alegreya Sans for everything else. See fonts/README.md.
const rozha = localFont({ src: "../fonts/rozha-one.woff2", variable: "--font-rozha", weight: "400" });
const alegreya = localFont({
  src: [
    { path: "../fonts/alegreya-sans-regular.woff2", weight: "400" },
    { path: "../fonts/alegreya-sans-bold.woff2", weight: "600 700" },
    { path: "../fonts/alegreya-sans-extrabold.woff2", weight: "800" },
  ],
  variable: "--font-alegreya",
  declarations: [{ prop: "size-adjust", value: "109%" }], // its small letters are low
});

export const metadata = {
  title: { default: "Evendoor: get your rent deposit back, fairly", template: "%s | Evendoor" },
  description: "Real rent deposit stories from Delhi-NCR and Bengaluru: how much comes back, how long it takes, and why money is cut.",
};
export const viewport = { themeColor: "#0d0907" };

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${rozha.variable} ${alegreya.variable}`}>
      {/* suppressHydrationWarning: browser extensions add attributes to <body> */}
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
