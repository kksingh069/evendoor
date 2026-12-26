"use client";
// What the landlord opens to settle the deposit: what changed, then the cuts.
import { useEffect, useState } from "react";
import { landlordSource } from "@/lib/home/remote";
import { SETTLE } from "@/lib/home/settleWords";
import LandlordPage, { NotOpen } from "../landlord/LandlordPage";
import PdfLink from "../landlord/PdfLink";
import { Photo } from "../landlord/Photos";
import { firstLanguage, useWords } from "../landlord/language";
import Bill from "./Bill";
import Changes from "./Changes";
import FirstList from "./FirstList";
import Revise from "./Revise";
import s from "../landlord/landlord.module.css";

export default function SettlePage() {
  return <LandlordPage words={SETTLE}>{(onLanguage) => <Settlement onLanguage={onLanguage} />}</LandlordPage>;
}

function Settlement({ onLanguage }) {
  const t = useWords();
  const [source, setSource] = useState(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    const from = landlordSource(location.hash.slice(1));
    from.settlement().then((d) => { setSource(from); setData(d); }, setError).finally(() => onLanguage(firstLanguage()));
  }, [onLanguage]);
  if (!data) return <NotOpen error={error} />;

  const who = data.tenant || t.tenant;
  const listed = data.round > 1 || data.turn !== "landlord";
  return (
    <>
      {data.own && <p className={s.own}><b>{t.own}</b> {t.ownHelp}</p>}
      <h1>{data.name}</h1>
      {!listed && <p className={s.lead}>{t.intro(data, who, t.day(data.moveOut.day))}</p>}
      {data.turn === "done" && <Settled data={data} />}
      {data.turn === "tenant" && <><h2>{t.waiting(who)}</h2><p>{t.waitingHelp}</p></>}
      {data.turn === "landlord" && listed && <><h2>{t.questioned(who)}</h2><p>{t.questionedHelp}</p></>}
      {listed && (
        <Bill t={t} rooms={data.rooms} deposit={data.deposit} cuts={data.cuts} sums={data.sums}
          photo={(id, alt) => <Photo key={id} id={id} alt={alt} source={source} />} />
      )}
      {data.turn === "landlord" && listed && !data.own && <Revise key={data.round} data={data} source={source} onDone={setData} />}
      <PdfLink data={data} source={source} />
      <Changes data={data} source={source} />
      {data.turn === "landlord" && !listed && !data.own && <FirstList data={data} source={source} onDone={setData} />}
    </>
  );
}

function Settled({ data }) {
  const t = useWords();
  return (
    <section className={s.done}>
      <div className={s.stamp} role="img" aria-label={t.settled}>
        <small>Evendoor</small><b>{t.settled}</b><small>{t.day(data.settled)}</small>
      </div>
      <div>
        <h2>{t.settledTitle(data.sums.refund)}</h2>
        <p>{t.settledHelp}</p>
      </div>
    </section>
  );
}
