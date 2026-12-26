// The letter as it will be printed, on a white sheet.
import { rupees } from "@/lib/money";
import { Row } from "@/components/settle/Bill";
import m from "./letter.module.css";

export default function LetterText({ letter: l }) {
  return (
    <article className={m.letter} lang={l.lang}>
      <h3>{l.title}</h3>
      <p className={m.soft}>{l.date}</p>
      {[l.to, l.from].map(({ label, lines }) => <p key={label}><span className={m.soft}>{label}</span><br />{lines.join(", ")}</p>)}
      <p>{l.hello}</p>
      {l.before.map((p) => <p key={p}>{p}</p>)}
      <div>
        {l.sums.map(([label, amount]) => <Row key={label} label={label} amount={amount} />)}
        <Row total label={l.owed[0]} amount={l.owed[1]} />
      </div>
      {l.open && (
        <div>
          <p className={m.soft}>{l.open.label}</p>
          <ul>{l.open.lines.map(([why, amount]) => <li key={why + amount}>{why}: {rupees(amount)}</li>)}</ul>
        </div>
      )}
      <p><b>{l.ask}</b></p>
      {l.after.map((p) => <p key={p}>{p}</p>)}
      <p className={m.soft}>{l.payTo}: ____________</p>
      <p>{l.thanks}<br />{l.name}</p>
      {l.proof.lines.length > 0 && (
        <div>
          <p className={m.soft}>{l.proof.label}</p>
          <ol>{l.proof.lines.map((x) => <li key={x}>{x}</li>)}</ol>
        </div>
      )}
    </article>
  );
}
