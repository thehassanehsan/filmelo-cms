// Start a form from a saved record: no nulls, dates as YYYY-MM-DD, and only the fields the form has
export const formFrom = (blank, saved) => {
  if (!saved) return { ...blank };
  const out = {};
  for (const k of Object.keys(blank)) {
    const v = saved[k] ?? blank[k];
    out[k] = typeof v === 'string' && /^\d{4}-\d\d-\d\dT/.test(v) ? v.slice(0, 10) : v;
  }
  return out;
};
