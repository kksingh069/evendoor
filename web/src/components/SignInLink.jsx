"use client";
// "Sign in" for visitors, "My homes" for someone who already is.
import { useEffect, useState } from "react";
import Link from "next/link";
import { me } from "@/lib/home/remote";

export default function SignInLink({ className }) {
  const [known, setKnown] = useState(false);
  useEffect(() => { me().then(({ user }) => setKnown(Boolean(user))); }, []);
  return <Link className={className} href={known ? "/app" : "/sign-in"}>{known ? "My homes" : "Sign in"}</Link>;
}
