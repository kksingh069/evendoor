import s from "./home.module.css";

// Says honestly where the photos are.
export default function Keeping({ signedIn, canSignIn }) {
  if (signedIn) return <p className={s.quiet}>Your homes are on this phone, with a safe copy in your account.</p>;
  return (
    <p className={s.quiet}>
      Your photos are only on this phone. If you clear the browser or lose the phone, they are gone. iPhones can also clear them after 7 days without a visit.
      {canSignIn ? <> <a href="/api/auth/google">Sign in to keep a safe copy</a>, or send the PDF to yourself.</> : " Please make the PDF and send it to yourself today."}
    </p>
  );
}

