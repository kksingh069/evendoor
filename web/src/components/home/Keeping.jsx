import Link from "next/link";
import s from "./home.module.css";

// Says honestly where the photos are.
export default function Keeping({ signedIn, canSignIn }) {
  if (signedIn) return <p className={s.quiet}>Your homes, photos and papers are on this phone, with a safe copy in your account.</p>;
  return (
    <p className={s.quiet}>
      Everything is only on this phone. If you clear the browser or lose the phone, it is gone. iPhones can also clear it after 7 days without a visit.
      {canSignIn ? <> <Link href="/sign-in">Sign in to keep a safe copy</Link>, or send the PDF to yourself.</> : " Please make the PDF and send it to yourself today."}
    </p>
  );
}

