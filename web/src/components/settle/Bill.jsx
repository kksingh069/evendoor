"use client";
// The cuts written like a bill: each with its reason, its answer and its amount, then the sums.
// `photo(id, alt)` draws a bill photo; the two sides load them in different ways.
import { rupees } from "@/lib/money";
import { placeOf } from "@/lib/home/settleWords";
import m from "./settle.module.css";

export default function Bill({ t, rooms, deposit, cuts, sums, photo, children }) {
  return (
    <div className={m.bill}>
      <Row label={t.deposit} amount={deposit} />
      {cuts.map((c) => (
        <div key={c.id} className={m.cut}>
          <Row label={c.why} amount={-c.amount} />
          <p className={m.about}>
            {c.item && <span>{placeOf(t, rooms, c.item)}</span>}
            {!c.bills.length && <span>{t.noBill}</span>}
            {c.reply && <b data-ok={c.reply.accept || undefined}>{c.reply.accept ? t.accepted : t.question}</b>}
          </p>
          {c.note && <p className={m.note}>{c.note}</p>}
          {c.reply && !c.reply.accept && (
            <div className={m.note}>
              {c.reply.note && <p>{c.reply.note}</p>}
              {c.reply.offer && <p><b>{t.offers(c.reply.offer)}</b></p>}
            </div>
          )}
          {c.bills.length > 0 && <div className={m.bills}>{c.bills.map((id) => photo(id, `${t.withBill}: ${c.why}`))}</div>}
          {children?.(c)}
        </div>
      ))}
      <Row total label={sums.open ? t.backIf : t.back} amount={sums.atLeast} />
    </div>
  );
}

export function Row({ label, amount, total }) {
  const words = amount < 0 ? `\u2212${rupees(-amount)}` : rupees(amount);
  return <p className={m.row} data-total={total || undefined}><span>{label}</span><i aria-hidden="true" /><b>{words}</b></p>;
}
