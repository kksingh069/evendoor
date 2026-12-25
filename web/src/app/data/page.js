import Link from "next/link";
import { connection } from "next/server";
import { Bar, Foot } from "@/components/Brand";
import { getStats } from "@/lib/api";
import { REASON } from "@/lib/survey";
import s from "./data.module.css";

export const metadata = {
  title: "What happens to rent deposits",
  description: "Public numbers on rent deposits in Delhi-NCR and Bengaluru, from tenants' own reports.",
};

// NoBroker's 2026 rent report, as printed by Business Standard and Trade Brains.
// Kept apart from our own numbers: theirs is a company survey, ours is anonymous reports.
const PUBLISHED = [
  { city: "Delhi-NCR", full: 58 },
  { city: "Bengaluru", full: 35 },
];

export default async function DataPage() {
  await connection(); // always today's numbers, never the ones from build time
  const stats = await getStats().catch(() => null);

  return (
    <div className="sheet" data-scene="sun">
      <Bar here="data" />
      <main className={s.main}>
        <section className={s.top}>
          <h1>What happens to rent deposits</h1>
          {stats ? (
            <div className={s.goal}>
              <p>
                <b>{stats.total}</b> of {stats.goal} stories collected
              </p>
              <Windows total={stats.total} goal={stats.goal} />
            </div>
          ) : (
            <p className={s.goal} role="status">Our numbers can&apos;t be loaded right now. Please try again in a minute.</p>
          )}
        </section>

        {stats?.cities.map((c) => (c.ready ? <City key={c.id} c={c} /> : <Closed key={c.id} c={c} min={stats.minGroup} />))}

        <section className={s.published}>
          <h2>What others have found</h2>
          <p>Tenants who got their full deposit back, from a 2026 survey by the rental company NoBroker. We did not collect these.</p>
          <ul>
            {PUBLISHED.map((p) => (
              <li key={p.city}>
                <span>{p.city}</span>
                <i style={{ width: `${p.full}%` }} />
                <b>{p.full}%</b>
              </li>
            ))}
          </ul>
          <p className={s.small}>
            Sources: <a href="https://www.business-standard.com/markets/news/rs-1-26-trillion-locked-in-as-security-deposit-with-property-owners-study-126071600400_1.html">Business Standard</a> for Delhi-NCR, <a href="https://tradebrains.in/money/indias-rental-deposit-crisis-1-3-lakh-crore-of-tenant-money-locked-with-landlords-top-6-cities-with-the-highest-frozen-security-deposits/">Trade Brains</a> for Bengaluru. We could not find how many people were asked.
          </p>
        </section>

        <section className={s.how}>
          <h2>How to read our numbers</h2>
          <ul>
            <li><b>They are not a scientific survey.</b> People choose to answer, and those who lost money may be keener to. Treat the numbers as a sign, not proof.</li>
            <li><b>10 reports or nothing.</b> A smaller group shows no numbers, so nobody can be picked out.</li>
            <li><b>We can&apos;t check each story.</b> We block repeats and amounts that can&apos;t be true, and remove reports that are clearly fake.</li>
            <li><b>People still waiting are left out</b> of the refund numbers until their story ends.</li>
          </ul>
          <Link href="/survey" className="button">Tell your story</Link>
        </section>
      </main>
      <Foot />
    </div>
  );
}

// One window per story needed; lit ones are in.
function Windows({ total, goal }) {
  return (
    <div className={s.windows} role="img" aria-label={`${Math.min(total, goal)} of ${goal} windows lit`}>
      {Array.from({ length: goal }, (_, i) => <i key={i} data-on={i < total} />)}
    </div>
  );
}

function Closed({ c, min }) {
  return (
    <section className={s.city}>
      <h2>{c.name}</h2>
      <p className={s.lead}>
        {c.reports === 0 ? "No reports yet." : `${c.reports} of ${min} reports.`} The numbers open at {min}, so nobody can be picked out.
      </p>
      <div className={s.doors} aria-hidden="true">
        {Array.from({ length: min }, (_, i) => <i key={i} data-on={i < c.reports} />)}
      </div>
    </section>
  );
}

function City({ c }) {
  const o = c.outcomes;
  return (
    <section className={s.city}>
      <h2>{c.name}</h2>
      {o ? (
        <>
          <p className={s.lead}>{o.full}% got the full deposit back.</p>
          <div className={s.split} role="img" aria-label={`Full deposit back ${o.full}%, part of it ${o.partly}%, nothing ${o.none}%`}>
            {[["full", "All of it"], ["partly", "Part of it"], ["none", "Nothing"]].map(([k, label]) =>
              o[k] > 0 && (
                <div key={k} data-k={k} style={{ flexGrow: o[k] }}>
                  <b>{o[k]}%</b>
                  <span>{label}</span>
                </div>
              ))}
          </div>
          <p className={s.small}>From {o.of} finished rentals.</p>
        </>
      ) : (
        <p className={s.lead}>Most people here are still waiting for their deposit.</p>
      )}

      <dl className={s.facts}>
        <Fact label="Usual deposit" value={`${c.medianMonths} months' rent`} note="Half paid more, half paid less" />
        {c.moneyKept && <Fact label="Kept by landlords" value={`${c.moneyKept.percent}%`} note="Of all deposit money reported" />}
        {c.withinMonth && <Fact label="Paid within a month" value={`${c.withinMonth.percent}%`} note={`Of ${c.withinMonth.of} refunds`} />}
        {c.wouldSend && <Fact label="Would send a photo report" value={`${c.wouldSend.percent}%`} note={`Of ${c.wouldSend.of} tenants`} />}
      </dl>

      <div className={s.pair}>
        {c.reasons.length > 0 && (
          <div>
            <h3>What money was cut for</h3>
            <Bars rows={c.reasons.map((r) => [REASON[r.reason], r.percent])} />
            <p className={s.small}>Of {c.cuts} people whose deposit was cut. One person can give several reasons.</p>
          </div>
        )}
        {c.photos && (
          <div>
            <h3>Full deposit back, with and without move-in photos</h3>
            <Bars rows={[["Had photos", c.photos.with.percent], ["No photos", c.photos.without.percent]]} />
            <p className={s.small}>Careful tenants may also be the ones who take photos, so this is a sign, not proof.</p>
          </div>
        )}
      </div>
    </section>
  );
}

function Fact({ label, value, note }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
      <dd className={s.small}>{note}</dd>
    </div>
  );
}

function Bars({ rows }) {
  return (
    <ul className={s.bars}>
      {rows.map(([label, p]) => (
        <li key={label}>
          <span>{label}</span>
          <div><i style={{ width: `${p}%` }} /></div>
          <b>{p}%</b>
        </li>
      ))}
    </ul>
  );
}
