import { showDay } from "@/lib/home/dates";
import { many, megabytes, STAGE, Wait } from "./parts";
import { useLoad } from "./useLoad";
import s from "./admin.module.css";

export default function Overview() {
  const { data: d, error, reload } = useLoad("/overview");
  if (!d) return <Wait error={error} reload={reload} />;
  const most = Math.max(1, ...Object.values(d.stages));
  return (
    <>
      <h1>{d.people === 0 ? "Nobody has signed in yet" : `${many(d.people, "person has", "people have")} signed in`}</h1>
      <p className={s.lead}>{d.new_people} new and {d.active_people} active in the last 7 days.</p>

      <div className={s.two}>
        <section>
          <h2>Contact today</h2>
          {d.due.length === 0 ? <p>Nobody is due. Set a follow-up date on a person&apos;s page and they appear here on that day.</p> : (
            <ul className={s.due}>
              {d.due.map((p) => <li key={p.id}><a href={`#/people/${p.id}`}><b>{p.name || p.email}</b><span>Since {showDay(p.follow_up_on)}</span></a></li>)}
            </ul>
          )}
        </section>
        <section>
          <h2>Where people stopped</h2>
          <ul className={s.steps}>
            {Object.entries(d.stages).map(([id, n]) => (
              <li key={id}><a href={`#/people?stage=${id}`}><span>{STAGE[id]}</span><i><i style={{ width: `${(n / most) * 100}%` }} /></i><b>{n}</b></a></li>
            ))}
          </ul>
        </section>
        <section>
          <h2>Saved for people</h2>
          <dl className={s.facts}>
            <div><dt>Homes</dt><dd>{d.homes}</dd></div>
            <div><dt>Photos</dt><dd>{d.photos}</dd></div>
            <div><dt>Papers</dt><dd>{d.papers}</dd></div>
            <div><dt>PDFs dated, with or without an account</dt><dd>{d.seals}</dd></div>
          </dl>
        </section>
        <section>
          <h2>Landlords and deposits</h2>
          <dl className={s.facts}>
            <div><dt>Move-in reports a landlord agreed with</dt><dd>{d.agreed}</dd></div>
            <div><dt>Deposits being settled</dt><dd>{d.settling}</dd></div>
            <div><dt>Deposits settled</dt><dd>{d.settled}</dd></div>
            <div><dt>Letters asking for the deposit</dt><dd>{d.letters}</dd></div>
          </dl>
        </section>
        <section>
          <h2>Limits</h2>
          <Meter label="Storage" now={d.bytes} of={d.limits.bytes} words={`${megabytes(d.bytes)} of ${megabytes(d.limits.bytes)}`} />
          <Meter label="Uploads this month" now={d.uploads} of={d.limits.uploads} words={`${d.uploads} of ${d.limits.uploads}`} />
          <Meter label="Survey answers" now={d.answers} of={d.limits.answers} words={`${d.answers} of ${d.limits.answers}, ${d.new_answers} this week`} goal />
        </section>
      </div>
    </>
  );
}

// A limit turns red near the end. A goal does not: more is better.
function Meter({ label, now, of, words, goal }) {
  const part = Math.min(1, now / of);
  return (
    <div className={s.meter}>
      <p><span>{label}</span><b>{words}</b></p>
      <i data-bad={(!goal && part > 0.8) || undefined}><i style={{ width: `${part * 100}%` }} /></i>
    </div>
  );
}
