import { Bar, Foot } from "@/components/Brand";
import Verify from "@/components/home/Verify";

export const metadata = {
  title: "Was this report changed?",
  description: "Check that an Evendoor PDF is exactly the same as on the day it was made. The PDF is not uploaded.",
};

export default function VerifyPage() {
  return (
    <div className="sheet" data-scene="desk">
      <Bar />
      <Verify />
      <Foot />
    </div>
  );
}
