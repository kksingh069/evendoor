import { Bar, Foot } from "@/components/Brand";
import Check from "@/components/Check";

export const metadata = {
  title: "Check your rent agreement",
  description: "Find the lines that can cost you your deposit, such as painting charges, lock-in and late refunds. Your agreement is read on your own device and never uploaded.",
};

export default function AgreementPage() {
  return (
    <div className="sheet" data-scene="wood">
      <Bar here="agreement" />
      <Check />
      <Foot />
    </div>
  );
}
