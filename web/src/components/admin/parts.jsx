// Small pieces the admin screens share.
import s from "./admin.module.css";

export const STAGE = { joined: "Only signed in", home: "Added a home", photos: "Took photos", report: "Made the report" };
export const megabytes = (n) => (n < 1024 * 1024 ? `${Math.ceil(n / 1024)} KB` : `${(n / 1024 / 1024).toFixed(n < 10 * 1024 * 1024 ? 1 : 0)} MB`);
export const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;

export function Wait({ error, reload }) {
  return error ? <p className={s.error} role="alert">{error} <button type="button" className={s.link} onClick={reload}>Try again</button></p> : <p role="status">Loading</p>;
}

export function Pages({ page, pages, go }) {
  if (pages < 2) return null;
  return (
    <nav className={s.pages} aria-label="Pages">
      <button type="button" className={s.link} disabled={page <= 1} onClick={() => go(page - 1)}>Newer</button>
      <span>Page {page} of {pages}</span>
      <button type="button" className={s.link} disabled={page >= pages} onClick={() => go(page + 1)}>Older</button>
    </nav>
  );
}
