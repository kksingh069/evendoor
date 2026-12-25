"use client";
import { useEffect } from "react";
import Link from "next/link";
import { me } from "@/lib/home/remote";
import s from "./home.module.css";

export default function SignIn() {
  // Somebody who is signed in already has nothing to do here.
  useEffect(() => { me().then(({ user }) => user && location.replace("/app")).catch(() => {}); }, []);
  return (
    <main className="beside">
      <h1>Lose the phone, not the proof</h1>
      <p className={s.lead}>Sign in, and your photos, papers and notes also get a private copy that only your account can open.</p>
      {/* A plain link: this leaves the site for Google. */}
      <a className={`button ${s.open}`} href="/api/auth/google">Continue with Google</a>
      <p className={s.quiet}><b>New here?</b> The same button makes your account. There is no form, because Google gives us your name and email address, never your password.</p>
      <p className={s.quiet}><b>We email that address</b> to welcome you, and each time your account signs in. You can also <Link href="/app">use Evendoor without an account</Link>.</p>
    </main>
  );
}
