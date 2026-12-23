// The five steps every video goes through, in order. Same words and colours wherever a brand's month is shown.
export const STEPS = [{ id: 'todo', label: 'To do' }, { id: 'doing', label: 'Underway' }, { id: 'review', label: 'Review' }, { id: 'ready', label: 'Completed' }, { id: 'posted', label: 'Posted' }];
export const countOf = (p) => ({ todo: Math.max(0, (p.planned || p.total) - p.total) + (p.todo ?? Math.max(0, p.total - p.edited - (p.doing || 0) - (p.review || 0))), doing: p.doing || 0, review: p.review || 0, ready: Math.max(0, p.edited - p.posted), posted: p.posted || 0 });
export const allOf = (p) => Math.max(p?.planned || 0, p?.total || 0);
export const monthWords = (p) => !allOf(p) ? 'No videos listed yet' : p.edited >= allOf(p) ? `All ${allOf(p)} finished` : `${p.edited} of ${allOf(p)} finished`;
