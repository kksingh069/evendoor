import Landlord from "@/components/landlord/Landlord";
import { Brand } from "@/components/Brand";

// WhatsApp shows this title and text under the link. It never gets the private part after #.
const about = { title: "Please check this home report", description: "Your tenant photographed the home. Look at the photos and say if you agree. No account needed." };
export const metadata = { ...about, openGraph: about, robots: { index: false }, referrer: "no-referrer" };

export default function AgreePage() {
  return (
    <div className="sheet" data-scene="wood">
      <header className="bar"><Brand /></header>
      <Landlord />
    </div>
  );
}
