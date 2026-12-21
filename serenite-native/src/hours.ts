// Lecture simple des horaires OpenStreetMap (opening_hours) pour savoir si un lieu est ouvert maintenant.
// Formats courants : « 24/7 », « Mo-Fr 08:00-20:00; Sa 09:00-13:00 », « Mo-Su 07:00-01:00 », « off ».
// Renvoie undefined si les horaires sont absents ou trop complexes (jours fériés, saisons…).
const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

function parseDays(spec: string): number[] | null {
  const out = new Set<number>();
  for (const part of spec.split(',')) {
    const p = part.trim();
    const m = p.match(/^(Mo|Tu|We|Th|Fr|Sa|Su)(?:-(Mo|Tu|We|Th|Fr|Sa|Su))?$/);
    if (!m) return null;
    const a = DAYS.indexOf(m[1]);
    const b = m[2] ? DAYS.indexOf(m[2]) : a;
    for (let i = a; ; i = (i + 1) % 7) {
      out.add(i);
      if (i === b) break;
    }
  }
  return [...out];
}

type Span = [start: number, end: number]; // minutes depuis minuit ; end peut dépasser 1440

function parseTimes(spec: string): Span[] | null {
  const spans: Span[] = [];
  for (const part of spec.split(',')) {
    const m = part.trim().match(/^(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})\+?$/);
    if (!m) return null;
    const s = +m[1] * 60 + +m[2];
    let e = +m[3] * 60 + +m[4];
    if (e <= s) e += 1440;
    spans.push([s, e]);
  }
  return spans;
}

export function isOpenNow(hours: string | undefined, now = new Date()): boolean | undefined {
  if (!hours) return undefined;
  const h = hours.trim();
  if (h === '24/7') return true;
  // Pour chaque jour de la semaine : les plages horaires (la dernière règle qui cite un jour l'emporte).
  const week: (Span[] | null)[] = Array(7).fill(null);
  for (const raw of h.split(';')) {
    const rule = raw.trim();
    if (!rule || /^(PH|SH)\b/.test(rule)) continue; // jours fériés, vacances : ignorés
    const m = rule.match(/^((?:(?:Mo|Tu|We|Th|Fr|Sa|Su)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?,?)+)?\s*(.*)$/);
    if (!m) return undefined;
    const days = m[1] ? parseDays(m[1].replace(/,$/, '')) : [0, 1, 2, 3, 4, 5, 6];
    const rest = m[2].trim();
    if (!days) return undefined;
    let spans: Span[] | null;
    if (rest === 'off' || rest === 'closed') spans = [];
    else if (rest === '24/7' || rest === '00:00-24:00') spans = [[0, 1440]];
    else spans = parseTimes(rest);
    if (!spans) return undefined;
    for (const d of days) week[d] = spans;
  }
  const day = (now.getDay() + 6) % 7; // lundi = 0
  const min = now.getHours() * 60 + now.getMinutes();
  const today = week[day];
  if (today?.some(([s, e]) => min >= s && min < e)) return true;
  // Plage de la veille qui déborde après minuit.
  const prev = week[(day + 6) % 7];
  if (prev?.some(([s, e]) => e > 1440 && min + 1440 >= s && min + 1440 < e)) return true;
  if (week.every((x) => x === null)) return undefined;
  return false;
}
