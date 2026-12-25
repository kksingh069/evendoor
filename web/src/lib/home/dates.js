const day = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric" });
const clock = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
export const showDay = (d) => day.format(new Date(d));
export const showTime = (d) => clock.format(new Date(d));
