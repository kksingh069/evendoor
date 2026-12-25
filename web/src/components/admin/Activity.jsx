import { showTime } from "@/lib/home/dates";
import { Wait } from "./parts";
import { useLoad } from "./useLoad";
import s from "./admin.module.css";

export default function Activity() {
  const { data, error, reload } = useLoad("/log");
  return (
    <>
      <h1>Activity</h1>
      <p className={s.lead}>Every change made in this admin area, newest first. It can&apos;t be edited here.</p>
      {!data ? <Wait error={error} reload={reload} /> : data.rows.length === 0 ? <p>No changes yet.</p> : (
        <table className={s.table}>
          <thead><tr><th>What</th><th>About</th><th>By</th><th>When</th></tr></thead>
          <tbody>
            {data.rows.map((r) => (
              <tr key={r.id}><td data-label="What"><b>{r.action}</b></td><td data-label="About">{r.about.startsWith("Person ") ? <a href={`#/people/${r.about.slice(7)}`}>{r.about}</a> : r.about}</td><td data-label="By">{r.admin}</td><td data-label="When">{showTime(r.created_at)}</td></tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
