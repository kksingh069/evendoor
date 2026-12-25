import MyData from "@/components/home/MyData";
import { Bar, Foot } from "@/components/Brand";

export const metadata = {
  title: "Download your data",
  description: "Everything you saved in Evendoor, in one file.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function MyDataPage() {
  return (
    <div className="sheet" data-scene="open">
      <Bar />
      <MyData />
      <Foot />
    </div>
  );
}
