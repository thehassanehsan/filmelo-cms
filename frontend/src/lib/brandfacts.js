export const monthGone = () => { const d = new Date(); return d.getDate() / new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); };
export const usd = (n) => `$${Math.round(n || 0).toLocaleString('en-US')}`;
