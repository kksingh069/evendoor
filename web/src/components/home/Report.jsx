"use client";
// The move-in report: what is still open, and its PDF.
import { CHECKS } from "@/lib/home/checklist";
import MakePdf from "./MakePdf";
import s from "./home.module.css";

export default function Report({ home, photos, pdf, p, children }) {
  const open = (c) => !c.done && !(c.optional && !c.photo);
  const left = p.rooms.flatMap((r) => r.checks.filter(open).map((c) => ({ ...c, room: r.room })));
  const old = pdf && pdf.made < (home.contentAt ?? home.changedAt);

  async function make(say) {
    const { makePdf, pdfName } = await import("@/lib/home/pdf");
    return { blob: await makePdf(home, photos, say), name: pdfName(home) };
  }
  return (
    <div className={s.report}>
      <h2>{home.moveOut ? "Your move-in report" : "The report"}</h2>
      {!photos.length ? <p>It appears here after your first photo.</p> : (
        <>
          {left.length > 0 && !home.moveOut && (
            <details>
              <summary>{left.length} {left.length === 1 ? "check is" : "checks are"} not finished</summary>
              <ul className={s.left}>
                {left.map((c) => (
                  <li key={c.room.id + c.id}>
                    <a href={`#/h/${home.id}/r/${c.room.id}`}>{c.room.name}: {CHECKS[c.id].name.toLowerCase()}</a> {c.photo ? "Say if it is fine or a problem" : "No photo yet"}
                  </li>
                ))}
              </ul>
            </details>
          )}
          <MakePdf home={home} kind="report" pdf={pdf} old={old} unfinished={left.length > 0} make={make}
            ready={home.moveOut ? "This PDF is dated and shows how the home was before." : "Your PDF is ready and dated. Send it to your landlord today, as a document."} />
        </>
      )}
      {children}
    </div>
  );
}
