import { useState } from 'react';
import { api } from '../../utils/api';
import { useGet } from '../../lib/useGet';
import { onColor } from '../../lib/color';
import { usd } from '../../lib/brandfacts';
import { tasksChanged } from '../../lib/tasks';
import { ChevronDown } from '../../lib/icons';
import { BrandFace } from '../../components/BrandFace';
import { AdsBar, AdsHistory, BrandAds, adHistory, adMonth, allTime, checked, hasAds, spent } from '../../components/Ads';
import { Roll, Spinner, plural, toast } from '../../components/ui';

// What every brand's ads have cost this month, biggest first
export const AdsPage = () => {
  const got = useGet(['/brands']), [open, setOpen] = useState(null);
  if (!got) return <div className="center-pad"><Spinner size="spinner-lg"/></div>;
  const all = got[0].filter(b => b.ads && (b.active || spent(b) > 0 || b.ads.months?.length > 0)), list = all.filter(hasAds).sort((a, b) => spent(b) - spent(a) || a.name.localeCompare(b.name)), none = all.filter(b => !hasAds(b));
  const total = list.reduce((n, b) => n + spent(b), 0), budget = list.reduce((n, b) => n + (Number(b.ads.budget) || 0), 0), yesterday = list.reduce((n, b) => n + (Number(b.ads.spentYesterday) || 0), 0), live = list.reduce((n, b) => n + (b.ads.active?.length || 0), 0), last = list.map(b => b.ads.verifiedAt).filter(Boolean).sort().pop(), at = adMonth(list.find(b => b.ads.month)?.ads || { verifiedAt: last });
  const by = new Map(); for (const b of list) for (const x of adHistory(b)) { const o = by.get(x.month) || { month: x.month, spent: 0, budget: 0 }; o.spent += x.spent; o.budget += x.budget || 0; by.set(x.month, o); }
  const past = [...by.values()].sort((x, y) => y.month.localeCompare(x.month));
  const save = (b) => async (body) => { await api.put(`/brands/${b.id}`, body); tasksChanged(); toast.success('Budget saved'); };
  if (!list.length) return <div className="card"><p>No ad spend has been read yet. It appears here after ORION has read Ads Manager on your laptop.</p></div>;
  return <div className="ads-page"><header className="ads-top"><div><h1>{usd(total)}</h1><p>spent on ads {at.words}{budget > 0 && `, out of ${usd(budget)}`}</p></div><dl><div><dt>Last day read</dt><dd><Roll value={usd(yesterday)}/></dd></div><div><dt>Live now</dt><dd><Roll value={live}/></dd></div><div><dt>Month gone</dt><dd><Roll value={`${Math.round(at.gone * 100)}%`}/></dd></div></dl></header>
    <p className="ads-when">{checked({ verifiedAt: last })}. The thin line on each bar is how much of the month has gone.</p>
    <ul className="ads-list">{list.map(b => { const on = open === b.id; return <li key={b.id} className={on ? 'on' : ''} style={{ '--b': b.color || '#3A4254', '--on-b': onColor(b.color || '#3A4254') }}>
      <button type="button" aria-expanded={on} onClick={() => setOpen(on ? null : b.id)}><BrandFace brand={b} size={52}/><span className="ads-name"><b>{b.name}</b><small>{b.ads.active?.length ? `${plural(b.ads.active.length, 'ad')} live` : 'Nothing live'}, {usd(b.ads.spentYesterday)} on the last day</small></span><span className="ads-num"><b>{usd(spent(b))}</b>{b.ads.budget > 0 && <small>of {usd(b.ads.budget)}</small>}{allTime(b) > spent(b) && <small className="ever">{usd(allTime(b))} so far</small>}</span><ChevronDown size={20}/></button>
      {!on && <AdsBar a={{ ...b.ads, spentMonth: spent(b) }}/>}{on && <BrandAds b={b} save={save(b)}/>}</li>; })}</ul>
    <AdsHistory list={past} title="All brands, all months together"/>
    {none.length > 0 && <p className="flow-none"><b>No ads:</b> {none.map(b => b.name).join(', ')}</p>}</div>;
};
