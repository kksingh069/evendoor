import Link from "next/link";
import { Bar, Foot } from "@/components/Brand";

export default function NotFound() {
  return (
    <div className="sheet">
      <Bar />
      <main style={{ padding: "8vh clamp(18px, 4vw, 56px) 80px" }}>
        <h1 style={{ fontSize: "clamp(40px, 7vw, 88px)", marginBottom: 24 }}>This door doesn&apos;t open</h1>
        <Link href="/" className="button">Go to the start</Link>
      </main>
      <Foot />
    </div>
  );
}
