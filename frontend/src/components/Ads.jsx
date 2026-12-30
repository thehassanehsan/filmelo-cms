import { useState } from 'react';
import { usd, monthGone } from '../lib/brandfacts';
import { timeAgo } from './ui';
import { EditField } from './EditField';

// Numbers read before this month began belong to the month they were read in
const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, named = (m, year) => new Date(`${m}-01T00:00:00`).toLocaleDateString('en-GB', { month: 'long', ...(year ? { year: 'numeric' } : {}) });
export const adMonth = (a) => { const m = a?.month || (a?.verifiedAt ? key(new Date(a.verifiedAt)) : key(new Date())), old = m !== key(new Date()); return { month: m, old, words: old ? `in ${named(m)}` : 'this month', gone: old ? 1 : monthGone() }; };
// Every month we know of, newest first. The month being read counts with its newest number.
export const adHistory = (b) => { const now = adMonth(b.ads).month, live = spent(b) > 0, l = (b.ads?.months || []).filter(x => !live || x.month !== now); return [...(live ? [{ month: now, spent: spent(b), budget: b.ads.budget || null }] : []), ...l].sort((x, y) => y.month.localeCompare(x.month)); };
export const allTime = (b) => adHistory(b).reduce((n, x) => n + x.spent, 0);
// All spend so far, with a bar for each month
export const AdsHistory = ({ list, title = 'All months together' }) => { const [all, setAll] = useState(false); if (!list.length) return null; const total = list.reduce((n, x) => n + x.spent, 0), top = Math.max(...list.map(x => x.spent), 1), short = list.length > 6 && !all;
  return <section className="ads-past"><h3>{title}</h3><div className="ads-all"><b>{usd(total)}</b><span>spent since {named(list[list.length - 1].month, true)}</span></div>
    <ul>{(short ? list.slice(0, 6) : list).map(x => <li key={x.month}><span>{named(x.month, true)}</span><i aria-hidden="true"><u style={{ width: `${Math.max(2, x.spent / top * 100)}%` }}/></i><b>{usd(x.spent)}</b>{x.budget > 0 && <small>of {usd(x.budget)}</small>}</li>)}</ul>
    {list.length > 6 && <button type="button" className="few-more" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${list.length} months`}</button>}
    {list.length < 2 && <p className="ads-when">Earlier months appear by themselves the next time your laptop is on.</p>}</section>; };
// Ad money for a brand this month, against the budget and against how much of the month has gone. Read by ORION from Ads Manager.
export const spent = (b) => Number(b.ads?.spentMonth) || 0;
export const hasAds = (b) => !!b.ads && (spent(b) > 0 || b.ads.months?.length > 0 || b.ads.budget > 0 || b.ads.active?.length > 0);
const pace = (a) => { const part = a.spentMonth / a.budget, { gone } = adMonth(a); return part > 1 ? ['over', `${usd(a.spentMonth - a.budget)} over the budget`] : part > gone + .12 ? ['fast', 'Spending faster than the month'] : part < gone - .2 ? ['slow', 'Spending slower than the month'] : ['ok', 'On track']; };
export const AdsBar = ({ a }) => { if (!(a.budget > 0)) return <p className="ads-none">No budget set</p>; const [k, words] = pace(a); return <div className={`ads-pace is-${k}`}><div className="ads-bar" role="img" aria-label={`${usd(a.spentMonth)} of ${usd(a.budget)} spent. ${words}`}><i style={{ width: `${Math.min(100, a.spentMonth / a.budget * 100)}%` }}/><u style={{ left: `${adMonth(a).gone * 100}%` }}/></div><p>{words}</p></div>; };
export const Live = ({ list }) => { const [all, setAll] = useState(false); return !list?.length ? <p className="ads-none">Nothing is live right now.</p> : <><ul className="ads-live">{(all ? list : list.slice(0, 4)).map(x => <li key={x}><span className="pulse"/>{x}</li>)}</ul>{list.length > 4 && <button type="button" className="few-more" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show ${list.length - 4} more`}</button>}</>; };
export const checked = (a) => a?.verifiedAt ? `Read from Ads Manager ${timeAgo(a.verifiedAt)}${adMonth(a).old ? '. This month’s numbers come once your laptop is on' : ''}` : 'Read from Ads Manager by ORION';
export const BrandAds = ({ b, save }) => { const a = b.ads || {}; return <div className="brand-ads"><div className="ads-sum"><b>{usd(a.spentMonth)}</b><span>spent {adMonth(a).words}{a.budget > 0 && ` of ${usd(a.budget)}`}</span>{!adMonth(a).old && <em>{usd(a.spentYesterday)} on the last day read</em>}</div><AdsBar a={{ ...a, spentMonth: spent(b) }}/>
  <h3>Live now{a.active?.length > 0 && <b>{a.active.length}</b>}</h3><Live list={a.active}/><EditField label="Budget for a month" type="number" min="0" inputMode="decimal" value={a.budget || ''} placeholder="No budget set" onSave={v => save({ budget: v })}/><AdsHistory list={adHistory(b)}/><p className="ads-when">{checked(a)}</p></div>; };
