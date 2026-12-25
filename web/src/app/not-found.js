import Link from "next/link";
import { Bar } from "@/components/Brand";

export default function NotFound() {
  return (
    <div className="sheet" data-scene="open">
      <Bar />
      <main className="beside">
        <h1>There is no room here</h1>
        <p style={{ margin: "16px 0 26px" }}>The address may be old or mistyped.</p>
        <Link href="/" className="button">Go to the start</Link>
      </main>
    </div>
  );
}
