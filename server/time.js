// Las fechas civiles del paquete no se convierten a instantes UTC.
const clock = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/La_Paz",
  year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", second: "2-digit",
  fractionalSecondDigits: 3, hourCycle: "h23", timeZoneName: "longOffset",
});

export function boliviaTimestamp(instant = new Date()) {
  const p = Object.fromEntries(clock.formatToParts(instant).map(({type, value}) => [type, value]));
  const offset = p.timeZoneName.replace("GMT", "");
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}.${p.fractionalSecond}${offset}`;
}
