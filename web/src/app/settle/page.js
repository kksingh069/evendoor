import SettlePage from "@/components/settle/SettlePage";
import { Brand } from "@/components/Brand";
import { hindi } from "../hindiFonts";

// WhatsApp shows this title and text under the link. It never gets the private part after #.
const about = { title: "Settle the deposit | डिपॉज़िट तय करें", description: "See the first and the last day side by side, and list your cuts with a reason and a bill. No account needed." };
export const metadata = { ...about, openGraph: about, robots: { index: false }, referrer: "no-referrer" };

export default function Page() {
  return (
    <div className={`sheet ${hindi}`} data-scene="wood">
      <header className="bar"><Brand /></header>
      <SettlePage />
    </div>
  );
}
