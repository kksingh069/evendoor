import { useEffect, useState } from "react";
import { showDay } from "@/lib/home/dates";
import { many, megabytes, Pages, STAGE, Wait } from "./parts";
import { useLoad } from "./useLoad";
import s from "./admin.module.css";

export default function People({ query }) {
  const start = new URLSearchParams(query);
  const [text, setText] = useState("");
  const [f, setF] = useState({ q: "", stage: start.get("stage") ?? "", due: false, page: 1 });
  const change = (part) => setF((old) => ({ ...old, page: 1, ...part }));
  // Wait for a pause in typing before asking the server.
  useEffect(() => {
    const t = setTimeout(() => setF((old) => (old.q === text ? old : { ...old, q: text, page: 1 })), 300);
    return () => clearTimeout(t);
  }, [text]);

  const ask = new URLSearchParams({ q: f.q, page: f.page, ...(f.stage && { stage: f.stage }), ...(f.due && { due: 1 }) });
  const { data, error, reload } = useLoad(`/people?${ask}`);
  const filtered = f.q || f.stage || f.due;

  return (
    <>
      <h1>People</h1>
      <div className={s.filters}>
        <label>Name or email<input type="search" value={text} maxLength={100} onChange={(e) => setText(e.target.value)} /></label>
        <label>Progress<select value={f.stage} onChange={(e) => change({ stage: e.target.value })}><option value="">Everyone</option>{Object.entries(STAGE).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
        <label className={s.tick}><input type="checkbox" checked={f.due} onChange={(e) => change({ due: e.target.checked })} />Follow-up is due</label>
      </div>
      {!data ? <Wait error={error} reload={reload} /> : data.total === 0 ? (
        <p>{filtered ? "Nobody matches this." : "Nobody has signed in yet. People who use Evendoor without signing in are never listed, because we don't know who they are."}</p>
      ) : (
        <>
          <p role="status">{many(data.total, "person", "people")}</p>
          <table className={s.table}>
            <thead><tr><th>Person</th><th>Progress</th><th>Saved</th><th>Joined</th><th>Last seen</th><th>Follow up</th></tr></thead>
            <tbody>
              {data.rows.map((p) => (
                <tr key={p.id}>
                  <td data-label="Person"><a href={`#/people/${p.id}`}><b>{p.name || "No name"}</b></a><small>{p.email}</small></td>
                  <td data-label="Progress">{STAGE[p.stage]}</td>
                  <td data-label="Saved">{many(p.homes, "home")}, {many(p.photos, "photo")}<small>{megabytes(p.bytes)}</small></td>
                  <td data-label="Joined">{showDay(p.created_at)}</td>
                  <td data-label="Last seen">{p.last_seen_at ? showDay(p.last_seen_at) : "Not known"}</td>
                  <td data-label="Follow up" data-due={p.due || undefined}>{p.follow_up_on ? showDay(p.follow_up_on) : "None"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pages page={data.page} pages={data.pages} go={(page) => setF({ ...f, page })} />
        </>
      )}
    </>
  );
}
