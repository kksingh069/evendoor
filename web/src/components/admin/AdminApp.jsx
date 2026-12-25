"use client";
// The admin area. The server decides who is an admin; this only draws what it sends.
import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Brand } from "@/components/Brand";
import { me } from "@/lib/home/remote";
import Overview from "./Overview";
import People from "./People";
import Person from "./Person";
import Answers from "./Answers";
import Activity from "./Activity";
import s from "./admin.module.css";

const useHash = () => useSyncExternalStore((l) => (addEventListener("hashchange", l), () => removeEventListener("hashchange", l)), () => location.hash.slice(2), () => "");
const TABS = [["", "Overview"], ["people", "People"], ["answers", "Survey answers"], ["activity", "Activity"]];

export default function AdminApp() {
  const path = useHash();
  const [who, setWho] = useState(undefined);
  useEffect(() => { me().then(({ user }) => setWho(user)); }, []);
  useEffect(() => { scrollTo(0, 0); }, [path]);

  const [route, query = ""] = path.split("?");
  const [tab, id] = route.split("/");

  return (
    <div className="sheet" data-scene={who?.admin ? "wood" : "signin"}>
      <header className={`bar ${who?.admin ? s.bar : ""}`}>
        <Brand />
        {who?.admin && (
          <nav aria-label="Admin">
            {TABS.map(([to, label]) => <a key={to} href={`#/${to}`} aria-current={tab === to ? "page" : undefined}>{label}</a>)}
          </nav>
        )}
      </header>
      <main className={who?.admin ? `leaf ${s.main}` : "beside"}>
        {who === undefined ? <p role="status">Checking your account</p>
          : !who ? <Closed title="Sign in first"><p>Use the Google account that is allowed to manage Evendoor. Then open this page again.</p><Link className="button" href="/sign-in">Sign in</Link></Closed>
          : !who.admin ? <Closed title="This page is not for your account"><p>You are signed in as {who.email}.</p><a className="button" href="/app">Go to My homes</a></Closed>
          : tab === "people" && id ? <Person key={id} id={id} />
          : tab === "people" ? <People key={query} query={query} />
          : tab === "answers" ? <Answers />
          : tab === "activity" ? <Activity />
          : <Overview />}
      </main>
    </div>
  );
}

function Closed({ title, children }) {
  return <><h1>{title}</h1><div className={s.closed}>{children}</div></>;
}
