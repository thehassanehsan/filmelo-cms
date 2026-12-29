import { useState } from 'react';
import { usd, monthGone } from '../lib/brandfacts';
import { timeAgo } from './ui';
import { EditField } from './EditField';

// Numbers read before this month began belong to the month they were read in
export const adMonth = (a) => { const d = a?.verifiedAt && new Date(a.verifiedAt), n = new Date(), old = d && (d.getMonth() !== n.getMonth() || d.getFullYear() !== n.getFullYear()); return { old: !!old, words: old ? `in ${d.toLocaleDateString('en-GB', { month: 'long' })}` : 'this month', gone: old ? 1 : monthGone() }; };
// Ad money for a brand this month, against the budget and against how much of the month has gone. Read by ORION from Ads Manager.
export const spent = (b) => Number(b.ads?.spentMonth) || 0;
export const hasAds = (b) => !!b.ads && (spent(b) > 0 || b.ads.budget > 0 || b.ads.active?.length > 0);
const pace = (a) => { const part = a.spentMonth / a.budget, { gone } = adMonth(a); return part > 1 ? ['over', `${usd(a.spentMonth - a.budget)} over the budget`] : part > gone + .12 ? ['fast', 'Spending faster than the month'] : part < gone - .2 ? ['slow', 'Spending slower than the month'] : ['ok', 'On track']; };
export const AdsBar = ({ a }) => { if (!(a.budget > 0)) return <p className="ads-none">No budget set</p>; const [k, words] = pace(a); return <div className={`ads-pace is-${k}`}><div className="ads-bar" role="img" aria-label={`${usd(a.spentMonth)} of ${usd(a.budget)} spent. ${words}`}><i style={{ width: `${Math.min(100, a.spentMonth / a.budget * 100)}%` }}/><u style={{ left: `${adMonth(a).gone * 100}%` }}/></div><p>{words}</p></div>; };
export const Live = ({ list }) => { const [all, setAll] = useState(false); return !list?.length ? <p className="ads-none">Nothing is live right now.</p> : <><ul className="ads-live">{(all ? list : list.slice(0, 4)).map(x => <li key={x}><span className="pulse"/>{x}</li>)}</ul>{list.length > 4 && <button type="button" className="few-more" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show ${list.length - 4} more`}</button>}</>; };
export const checked = (a) => a?.verifiedAt ? `Read from Ads Manager ${timeAgo(a.verifiedAt)}${adMonth(a).old ? '. This month’s numbers come once your laptop is on' : ''}` : 'Read from Ads Manager by ORION';
export const BrandAds = ({ b, save }) => { const a = b.ads || {}; return <div className="brand-ads"><div className="ads-sum"><b>{usd(a.spentMonth)}</b><span>spent {adMonth(a).words}{a.budget > 0 && ` of ${usd(a.budget)}`}</span>{!adMonth(a).old && <em>{usd(a.spentYesterday)} on the last day read</em>}</div><AdsBar a={{ ...a, spentMonth: spent(b) }}/>
  <h3>Live now{a.active?.length > 0 && <b>{a.active.length}</b>}</h3><Live list={a.active}/><EditField label="Budget for a month" type="number" min="0" inputMode="decimal" value={a.budget || ''} placeholder="No budget set" onSave={v => save({ budget: v })}/><p className="ads-when">{checked(a)}</p></div>; };
