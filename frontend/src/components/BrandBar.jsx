// A brand's month in one bar: edited in front, posted on top of it
export const BrandBar = ({ p }) => <span className="bb" role="img" aria-label={p?.total ? `${p.edited} of ${p.total} edited, ${p.posted} posted` : 'No videos planned'}><i style={{ transform: `scaleX(${p?.total ? p.edited / p.total : 0})` }}/><i className="out" style={{ transform: `scaleX(${p?.total ? p.posted / p.total : 0})` }}/></span>;
export const barWords = (p) => !p?.total ? 'No videos listed this month' : p.posted === p.total ? `All ${p.total} posted` : `${p.edited} of ${p.total} edited, ${p.posted} posted`;
