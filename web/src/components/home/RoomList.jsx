// The rooms of a home, with one little window for each check. Used at move-in and at move-out.
import s from "./home.module.css";

function howFar(done, of) {
  if (!of) return "No photos";
  return done === of ? "Done" : `${done} of ${of}`;
}

export default function RoomList({ home, rows }) {
  return (
    <ul className={s.rooms}>
      {rows.map(({ room, lights, done, of }) => (
        <li key={room.id}>
          <a href={`#/h/${home.id}/r/${room.id}`}>
            <span>{room.name}</span>
            <span className={s.lights} aria-hidden="true">{lights.map((is, i) => <i key={i} data-is={is} />)}</span>
            <small>{howFar(done, of)}</small>
          </a>
        </li>
      ))}
    </ul>
  );
}
