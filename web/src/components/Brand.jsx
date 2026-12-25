import Link from "next/link";
import SignInLink from "./SignInLink";

// A door standing exactly half open.
export function Mark() {
  return (
    <svg viewBox="0 0 24 30" aria-hidden="true">
      <path d="M2 1h20v28H2z" fill="none" stroke="currentColor" strokeWidth="2.4" />
      <path d="M2 1l11 4.5v23L2 29z" fill="currentColor" />
      <circle cx="10.2" cy="16.5" r="1.4" fill="var(--brass)" />
    </svg>
  );
}

export function Brand() {
  return (
    <Link href="/" className="brand">
      <Mark />
      Evendoor
    </Link>
  );
}

export function Bar({ here }) {
  return (
    <header className="bar">
      <Brand />
      <nav aria-label="Main">
        <Link href="/app">Move-in report</Link>
        {here !== "agreement" && <Link href="/agreement" data-extra>Check an agreement</Link>}
        {here !== "data" && <Link href="/data" data-extra>The data</Link>}
        {here !== "survey" && <Link data-extra href="/survey">Tell your story</Link>}
        {here !== "signin" && <SignInLink />}
      </nav>
    </header>
  );
}

export function Foot() {
  return (
    <footer className="foot">
      <Link href="/">The walk</Link>
      <Link href="/app">Move-in report</Link>
      <Link href="/agreement">Check an agreement</Link>
      <Link href="/data">The data</Link>
      <Link href="/survey">Tell your story</Link>
      <Link href="/verify">Check a report PDF</Link>
      <Link href="/privacy">Privacy</Link>
      <span>Evendoor explains, it does not give legal advice.</span>
    </footer>
  );
}
