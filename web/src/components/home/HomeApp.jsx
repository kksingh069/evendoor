"use client";
// The move-in report. One page with a few screens, chosen by the part after #, so that
// keeping one page is enough to work without internet.
import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Brand } from "@/components/Brand";
import { progress } from "@/lib/home/checklist";
import { beforePhotos, compareHome } from "@/lib/home/moveout";
import * as store from "@/lib/home/store";
import { useHomes } from "@/lib/home/store";
import NewHome from "./NewHome";
import Home from "./Home";
import Keeping from "./Keeping";
import Room from "./Room";
import OutRoom from "./moveout/OutRoom";
import s from "./home.module.css";

const readHash = () => location.hash.slice(2);
const useHash = () => useSyncExternalStore((l) => (addEventListener("hashchange", l), () => removeEventListener("hashchange", l)), readHash, () => "");

const SIGNIN = {
  cancelled: "Sign-in was cancelled. Nothing changed.",
  expired: "That sign-in took too long. Please try again.",
  failed: "Google did not accept the sign-in. Please try again.",
  off: "Sign-in is not switched on yet. Your reports are kept on this phone.",
};

// Keeps this page and its files for use without internet.
async function prepareOffline() {
  if (!("serviceWorker" in navigator) || process.env.NODE_ENV !== "production") return;
  await navigator.serviceWorker.register("/sw.js");
  const { active } = await navigator.serviceWorker.ready;
  await Promise.all([import("@/lib/home/pdf"), import("@/lib/home/pdfMoveOut"), import("@/lib/home/pdfSettlement"), import("@/lib/home/pdfLetter")]); // the PDF makers too, or they would be missing in the flat
  const files = performance.getEntriesByType("resource").map((e) => new URL(e.name)).filter((u) => u.origin === location.origin && u.pathname.startsWith("/_next/static/")).map((u) => u.pathname);
  active.postMessage({ type: "keep", files: [...new Set([...files, "/app/rozha.ttf", "/app/alegreya.ttf", "/real/paper.webp", "/real/leaf.webp", "/real/paint.webp", "/real/wood.webp", "/real/scene-proof.webp", "/real/scene-proof-s.webp"])] });
}

export default function HomeApp() {
  const data = useHomes();
  const path = useHash();
  const [notice, setNotice] = useState(null);
  const [signedIn, setSignedIn] = useState(false); // just came back from Google
  const [offlineReady, setOfflineReady] = useState(false);

  useEffect(() => {
    store.start();
    const signin = new URLSearchParams(location.search).get("signin");
    if (signin) history.replaceState(null, "", `/app${location.hash}`);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the address is known only in the browser
    if (SIGNIN[signin]) setNotice(SIGNIN[signin]);
    else if (signin === "done") setSignedIn(true);
    const heard = (e) => e.data?.type === "kept" && setOfflineReady(e.data.all);
    navigator.serviceWorker?.addEventListener("message", heard);
    prepareOffline().catch(() => {});
    return () => navigator.serviceWorker?.removeEventListener("message", heard);
  }, []);
  useEffect(() => {
    scrollTo(0, 0);
  }, [path]);

  const [screen, homeId, , roomId] = path.split("/");
  const homes = data.homes.filter((h) => !data.me || store.mine(h, data.me));
  const home = screen === "h" ? homes.find((h) => h.id === homeId) : null;
  const photos = home ? data.photos.filter((p) => p.home === home.id) : [];
  const room = home?.rooms.find((r) => r.id === roomId);

  const paper = data.loaded && !data.broken && (screen === "new" || home); // a form to fill in
  const first = data.loaded && !data.broken && !paper && !homes.length;

  return (
    <div className={`sheet ${s.app}`} data-scene={first ? "proof" : "wood"}>
      <header className="bar">
        <Brand />
        <Account data={data} />
      </header>
      <main className={first ? "beside" : `${s.main} ${paper ? `leaf ${s.onPaper}` : ""}`}>
        {notice && <p className={s.notice} role="status">{notice} <button type="button" onClick={() => setNotice(null)}>Close</button></p>}
        {signedIn && data.me && <p className={s.notice} role="status">You are signed in as {data.me.email}. Emails from Evendoor go to this address. <button type="button" onClick={() => setSignedIn(false)}>Close</button></p>}
        {data.trouble && <p className={s.notice} role="alert">{data.trouble}</p>}
        {!data.loaded ? (
          <p className={s.quiet} role="status">Opening your homes</p>
        ) : data.broken ? (
          <section>
            <h1>This browser can&apos;t keep photos</h1>
            <p className={s.lead}>It may be a private window. Please open evendoor.vercel.app/app in a normal window.</p>
          </section>
        ) : screen === "new" ? (
          <NewHome first={!homes.length} account={data.me?.email} />
        ) : room && home.moveOut ? (
          <OutRoom key={room.id} home={home} room={room} photos={photos} />
        ) : room ? (
          <Room key={room.id} home={home} room={room} photos={photos} />
        ) : home ? (
          <Home key={home.id} home={home} photos={photos} papers={data.papers.filter((p) => p.home === home.id)} signedIn={Boolean(data.me)} canSignIn={data.canSignIn} mail={{ confirmed: Boolean(data.passes[home.email]), codeSent: data.codeFor === home.email, mailing: data.mailing, account: data.me?.email }} />
        ) : (
          <List homes={homes} photos={data.photos} data={data} offlineReady={offlineReady} />
        )}
      </main>
    </div>
  );
}

function howFar(home, photos) {
  const { done, of } = home.moveOut ? compareHome(home, photos) : progress(home, beforePhotos(photos));
  if (home.moveOut) return done === of ? "Moving out. Everything is compared" : `Moving out. ${done} of ${of} checks compared`;
  return done === of ? "Every check is done" : `${done} of ${of} checks done`;
}

function List({ homes, photos, data, offlineReady }) {
  if (!homes.length) {
    return (
      <>
        <h1>Photograph your new home before you unpack</h1>
        <p className={s.lead}>Go room by room with a short checklist. You get a dated PDF that shows what was already broken, stained or damp.</p>
        <ol className={s.steps}>
          <li><b>Walk through.</b> We tell you where to look in each room.</li>
          <li><b>Mark problems.</b> One tap for damp, cracks, leaks and more.</li>
          <li><b>Send the PDF</b> to your landlord on the same day.</li>
        </ol>
        <a href="#/new" className="button">Add your home</a>
        <p className={s.quiet}>{offlineReady ? "Ready to use without internet." : "Works without internet once this page has loaded."} No account needed.</p>
      </>
    );
  }
  return (
    <section>
      <h1>My homes</h1>
      <ul className={s.tags}>
        {homes.map((h) => (
          <li key={h.id}>
            <a href={`#/h/${h.id}`} className={s.tag}>
              <i aria-hidden="true" />
              <strong>{h.name}</strong>
              <span>{howFar(h, photos.filter((x) => x.home === h.id))}</span>
            </a>
          </li>
        ))}
      </ul>
      <a href="#/new" className="button">Add another home</a>
      <Keeping signedIn={Boolean(data.me)} canSignIn={data.canSignIn} />
    </section>
  );
}

function Account({ data }) {
  const [open, setOpen] = useState(false);
  const [sure, setSure] = useState(false);
  if (!data.me) {
    return data.canSignIn ? <Link className={s.signin} href="/sign-in">Sign in</Link> : <Link className={s.signin} href="/agreement">Check an agreement</Link>;
  }
  const words = { saving: data.left ? `Saving ${data.left} ${data.left === 1 ? "file" : "files"}` : "Saving", saved: "Safe copy saved", waiting: "Waiting for internet", trouble: "Not saved", idle: "" }[data.sync];
  return (
    <div className={s.account}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}><span role="status">{words}</span> {data.me.name?.split(" ")[0] || "Account"}</button>
      {open && (
        <div className={s.menu}>
          <p>{data.me.email}</p>
          {data.me.admin && <p><Link href="/admin">Open admin</Link></p>}
          <p><Link href="/my-data">Download my data</Link></p>
          <button type="button" onClick={() => { setOpen(false); store.signOut(); }}>Sign out</button>
          {sure ? (
            <button type="button" data-bad onClick={() => { setOpen(false); store.deleteAccount(); }}>Yes, delete my account and safe copy</button>
          ) : (
            <button type="button" onClick={() => setSure(true)}>Delete account</button>
          )}
        </div>
      )}
    </div>
  );
}
