import { useState } from "react";
import { showDay } from "@/lib/home/dates";
import { rupees } from "@/lib/money";
import { CITY, HOME, REASON, SEND } from "@/lib/survey";
import { many, Pages, Wait } from "./parts";
import { admin, useLoad } from "./useLoad";
import s from "./admin.module.css";

const BACK = { full: "All of it", partial: "Part of it", none: "Nothing", waiting: "Still waiting" };

export default function Answers() {
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(null);
  const [trouble, setTrouble] = useState(null);
  const { data, error, reload } = useLoad(`/answers?page=${page}`);

  async function hide(r) {
    setBusy(r.id);
    setTrouble(null);
    await admin("PUT", `/answers/${r.id}`, { hidden: !r.hidden }).then(reload, (err) => setTrouble(err.message));
    setBusy(null);
  }

  return (
    <>
      <h1>Survey answers</h1>
      <p className={s.lead}>Nobody&apos;s name is here: the survey never asks. Hide an answer only if it is clearly fake. It then leaves the public numbers, and you can bring it back.</p>
      <p className={s.error} role="alert">{trouble}</p>
      {!data ? <Wait error={error} reload={reload} /> : data.total === 0 ? <p>No answers yet. Share evendoor.vercel.app/survey to get the first one.</p> : (
        <>
          <p role="status">{many(data.total, "answer")}</p>
          <table className={s.table}>
            <thead><tr><th>Home</th><th>Rent and deposit</th><th>Came back</th><th>Money cut for</th><th>Photo report</th><th>Sent</th><th><span className="hush">Hide</span></th></tr></thead>
            <tbody>
              {data.rows.map((r) => (
                <tr key={r.id} data-hidden={r.hidden || undefined}>
                  <td data-label="Home"><b>{CITY[r.city]}</b><small>{[r.area, HOME[r.home_type], r.moved_out_year].filter(Boolean).join(", ")}</small></td>
                  <td data-label="Rent and deposit">{rupees(r.rent)}<small>Deposit {rupees(r.deposit)}</small></td>
                  <td data-label="Came back">{BACK[r.outcome]}{r.outcome === "partial" && <small>{rupees(r.returned)}</small>}</td>
                  <td data-label="Money cut for">{r.reasons.map((x) => REASON[x]).join(", ") || "Nothing"}</td>
                  <td data-label="Photo report">{r.had_photos ? "Had photos" : "No photos"}<small>Would send one: {SEND[r.would_send]}</small></td>
                  <td data-label="Sent">{showDay(r.created_at)}</td>
                  <td><button type="button" className={s.link} disabled={busy === r.id} onClick={() => hide(r)}>{r.hidden ? "Show again" : "Hide"}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pages page={data.page} pages={data.pages} go={setPage} />
        </>
      )}
    </>
  );
}
