// Which month a project belongs to. Trello keeps every old "Project August" card, so work left over in one must not look like work for today.
const day = `(NOW() AT TIME ZONE 'UTC'+INTERVAL '5 hours')::date`; // the team's day
const NAMES = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const monthOf = (title) => { const w = String(title || '').toLowerCase().match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/g)?.find(x => NAMES.some(n => n === x || n.slice(0, 3) === x || x === 'sept')); return w ? NAMES.findIndex(n => n.startsWith(w.slice(0, 3))) : -1; };
// a card renamed here still belongs to the month Trello gave it
const monthFor = (p) => { const m = monthOf(p.title); return m >= 0 ? m : monthOf(p.orion_title); };
const inText = (p) => `array_position(ARRAY['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'],substring(lower(${p}) from '\\m(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)(?:uary|ruary|ch|il|e|y|ust|t|tember|ober|ember)?\\M'))`;
const inTitle = (p) => `COALESCE(${inText(`${p}.title`)},${inText(`${p}.orion_title`)})`;
// months since the one in the title: 0 this month, 11 next month. The first week of a month still finishes the one before it.
const old = (p) => `COALESCE((EXTRACT(MONTH FROM ${day})::int-${inTitle(p)}+12)%12 BETWEEN (CASE WHEN EXTRACT(DAY FROM ${day})<=7 THEN 2 ELSE 1 END) AND 10,${p}.due_date<${day}-45,false)`;
// Never finished, never given to anyone, and its month is over
const leftover = (t, p) => `(${t}.orion_item IS NOT NULL AND ${t}.status<>'done' AND ${t}.assigned_to IS NULL AND ${old(p)})`;
module.exports = { NAMES, monthOf, monthFor, leftover };
