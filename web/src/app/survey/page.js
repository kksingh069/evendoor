import { Bar, Foot } from "@/components/Brand";
import Survey from "@/components/Survey";

export const metadata = {
  title: "Tell your deposit story",
  description: "A 2-minute, anonymous survey about a past rental in Delhi-NCR or Bengaluru. No login, no name.",
};

export default function SurveyPage() {
  return (
    <div className="sheet" data-scene="wood">
      <Bar here="survey" />
      <Survey />
      <Foot />
    </div>
  );
}
