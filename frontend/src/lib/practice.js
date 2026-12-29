import { setPractice } from '../utils/api';
import { addDays, dayKey, tasksChanged, today } from './tasks';

// A small made-up world for the tutorial: one brand, one editor, one video. The real screens run on it,
// so people press the real buttons, and everything is gone when the chapter ends.
export const SAMPLE = 'https://drive.google.com/file/d/filmelo-practice/view';
const BRAND = { id: 'p-brand', client_id: 'p-client', name: 'Practice Kitchen', industry: 'Restaurant', color: '#C2410C', website: null, posting_days: [2, 5], active: true, linked: true, orion_at: null, ig: null, followers: 1240, picture: null, deliver: '8 videos', project: null, posted: null, last_post: null, ads: { budget: 500, spentMonth: 320, spentYesterday: 14, active: ['Winter menu reel'], verifiedAt: null }, note: null, flag: null, is_hidden: false, is_private: false };
const PROJECT = { id: 'p-project', title: 'This month', client_id: 'p-client', client_name: BRAND.name, status: 'active', priority: 'medium', is_private: false };
const MAYA = { id: 'p-maya', name: 'Maya Practice', role: 'professional', avatar_initials: 'MP', is_active: true, pending: false, flat_rate: null };
const FRESCO = { id: 'p-login', name: 'Practice Kitchen', brands: 'Practice Kitchen', own: true };
const portal = () => ({ project: { id: PROJECT.id, title: PROJECT.title, brand: BRAND.name }, logins: [FRESCO], viewers: S.shown ? [FRESCO.id] : [], videos: S.tasks.map(t => ({ id: t.id, title: t.title, kind: 'video', status: t.status, posted: !!t.posted, has_video: !!t.drive_link, viewers: t.viewers.map(v => v.id) })) });
let S = null;
const task = (t) => ({ description: null, notes: null, status: 'todo', priority: 'medium', due_date: addDays(today(), 1), planned_for: null, monetary_value: '15.00', tags: null, project_id: PROJECT.id, project_title: PROJECT.title, client_id: BRAND.client_id, client_name: BRAND.name, client_color: BRAND.color, card_id: null, earned: '0', kind: 'video', drive_link: null, drive_open: true, posted_on: null, post: null, viewers: [], footage: null, shoot: null, mine: true, is_private: false, comments: [], created_at: new Date().toISOString(), updated_at: new Date().toISOString(), completed_at: null, ...t });
const given = (id) => { const p = [MAYA, S.me].find(x => x.id === id); return { assigned_to: id || null, assignee_name: p?.name || null, assignee_initials: p?.avatar_initials || null }; };
const file = (f) => ({ client_id: BRAND.client_id, client_name: BRAND.name, project_id: null, project_title: null, status: 'draft', revision_number: 1, description: '', created_at: new Date().toISOString(), is_private: false, remarks: [], ...f });
const change = (t, b) => { const n = { ...t, ...b, ...('assigned_to' in b ? given(b.assigned_to) : {}) }; if (b.status) { n.footage = ['shot', 'uploaded'].includes(b.status) ? b.status : null; if (n.footage) n.status = 'todo'; n.posted = b.status === 'posted'; if (n.posted) n.status = 'done'; else n.posted_on = null; n.completed_at = n.status === 'done' ? new Date().toISOString() : null; n.earned = n.status === 'done' ? n.monetary_value || '0' : '0'; } return n; };

const SHOOT = () => ({ id: 'p-shoot', title: 'Shooting of Practice Kitchen', day: today(), start_time: '14:00', place: 'At the restaurant', note: '', footage_link: null, client_id: BRAND.client_id, is_private: false, brand: { id: BRAND.id, name: BRAND.name, industry: BRAND.industry, color: BRAND.color, picture: null }, crew: [S.me], on_it: true, videos: S.reel.map(v => ({ ...v })) });
const POST = () => { const t = S.tasks.find(x => x.posted_on); return { id: 'p-post', brand_id: BRAND.id, day: today(), type: 'Reel', alias: t?.title || null, task_id: t?.id || null, caption: 'Our winter menu is here. Come and try it.', url: '', picture: null, stats: { views: 2400, likes: 180, comments: 12 } }; };
const answer = (method, full, body) => {
  const path = full.split('?')[0], [, a, b, c] = path.split('/'), t = S.tasks.find(x => x.id === b);
  if (method === 'GET') {
    if (path === '/tasks') return S.tasks;
    if (path === '/tasks/made') return S.tasks.filter(x => !x.posted_on).map(x => ({ id: x.id, title: x.title, kind: 'video', status: x.status, posted: !!x.posted, project_title: PROJECT.title }));
    if (a === 'tasks' && b === 'earnings') return S.tasks.filter(x => x.assigned_to === S.me.id).map(x => ({ ...x, days_late: 0 }));
    if (a === 'tasks') return t;
    if (path === '/shoots') return [SHOOT()];
    if (a === 'shoots') return c === 'choices' ? { home: PROJECT.id, projects: [{ id: PROJECT.id, title: PROJECT.title, status: 'active', videos: [] }] } : SHOOT();
    if (a === 'portal') return portal();
    if (path === '/posts/free') return S.tasks.some(x => x.posted_on) ? [] : [POST()];
    if (path === '/users') return [MAYA, S.me];
    if (path === '/projects') return [PROJECT];
    if (path === '/clients') return [{ id: BRAND.client_id, company_name: BRAND.name, industry: BRAND.industry, status: 'active', color: BRAND.color, people: [] }];
    if (path === '/brands') return [BRAND];
    if (path === '/brands/progress') { const n = (s) => S.tasks.filter(x => x.status === s).length; return [{ brand_id: BRAND.id, active: true, project: { ...PROJECT, card_id: null }, total: S.tasks.length, edited: n('done'), posted: 0, review: n('review'), todo: n('todo'), list: S.tasks.map(t => ({ id: t.id, title: t.title, status: t.status, posted: !!t.posted, on: t.posted_on })), statics: [], doing: n('in_progress'), nobody: S.tasks.filter(x => !x.assigned_to).length, posts: 1, videos: 1, last: today(), spare: 0 }]; }
    if (a === 'brands') return { ...BRAND, cards: [], posts: [], projects: [PROJECT] };
    if (path === '/board') return { read_at: null, lists: [{ key: BRAND.id, name: BRAND.name, brand: { ...BRAND, open: true }, cards: [{ id: 'p-card', brand_id: BRAND.id, list_name: null, project_id: PROJECT.id, url: null, title: PROJECT.title, due_date: addDays(today(), 6), notes: null, flag: null, color: null, labels: [{ c: '#FF8A1F', n: 'Video' }], pos: 0, created_at: new Date().toISOString(), people: [], stage: 'in_progress', statics: 0, statics_done: 0, items: [...S.tasks, ...S.free].map(t => ({ id: t.id, title: t.title, status: t.status, posted: !!t.posted, kind: 'video', assigned_to: t.assigned_to, assignee_name: t.assignee_name, assignee_initials: t.assignee_initials })), comments: 0, videos: S.tasks.length, videos_done: S.tasks.filter(x => x.status === 'done').length, nobody: 0, makers: [S.me.role === 'admin' ? MAYA.id : S.me.id], checks: 0, checks_done: 0, is_private: false }] }] };
    if (path === '/posting/coming') return [];
    if (path === '/posting') return { checklist: [{ id: 'live', label: 'Post is live' }, { id: 'thumbnail', label: 'Thumbnail set' }, { id: 'story', label: 'Story shared' }, { id: 'collab', label: 'Collaboration sent' }], slots: [{ ...S.slot, videos: S.tasks.filter(x => x.posted_on === S.slot.date).map(x => ({ id: x.id, title: x.title, kind: 'video' })) }] };
    if (path === '/posts') { const m = today().slice(0, 7); return { months: [{ month: m, n: 1 }], month: m, posts: [POST()], brands: [{ ...BRAND, posts: 1 }] }; }
    if (path === '/deliverables') return S.files;
    if (a === 'deliverables') return S.files.find(x => x.id === b);
    return undefined; // everything else is only read, from the real server
  }
  if (a === 'tasks' && method === 'POST' && !b) { const n = task({ ...body, id: 'p-new', due_date: body.due_date || null, ...given(body.assigned_to) }); S.tasks = [n, ...S.tasks.filter(x => x.id !== n.id)]; return n; }
  if (a === 'tasks' && c === 'take') { const f = S.free.find(x => x.id === b); if (f) { S.free = S.free.filter(x => x.id !== b); S.tasks = [...S.tasks, { ...f, ...given(S.me.id) }]; } return f; }
  if (a === 'tasks' && c === 'drop') { const f = S.tasks.find(x => x.id === b); if (f) { S.tasks = S.tasks.filter(x => x.id !== b); S.free = [...S.free, { ...f, ...given(null), status: 'todo' }]; } return {}; }
  if (t && method === 'POST' && c === 'comments') { const n = { id: `c${Date.now()}`, content: body.content, user_name: S.me.name, avatar_initials: S.me.avatar_initials, created_at: new Date().toISOString() }; t.comments = [...t.comments, n]; return n; }
  if (a === 'shoots' && c === 'stage') { S.reel = S.reel.map(v => !body.ids || body.ids.includes(v.id) ? { ...v, footage: body.stage === 'todo' ? null : body.stage } : v); return SHOOT(); }
  if (a === 'shoots' && c === 'videos' && method === 'POST') { S.reel = [...S.reel, ...(body.titles || []).map((title, i) => ({ ...S.reel[0], id: `p-reel${S.reel.length + i}`, title, footage: null }))]; return SHOOT(); }
  if (a === 'shoots') return SHOOT();
  if (a === 'portal' && method === 'PUT') { if (body.tasks) { S.shown = S.shown || body.on; S.tasks = S.tasks.map(x => body.tasks.includes(x.id) ? { ...x, viewers: body.on ? [FRESCO] : [] } : x); } else { S.shown = body.project; if (!S.shown) S.tasks = S.tasks.map(x => ({ ...x, viewers: [] })); } return portal(); }
  if (t && c === 'look') return { drive_open: true };
  if (t && c === 'post' && method === 'PUT') { const on = body.post_id || body.date, n = { ...change(t, { status: on ? 'posted' : 'done' }), posted_on: on ? today() : null, post: on ? { ...POST(), views: 2400 } : null }; S.tasks = S.tasks.map(x => x.id === b ? n : x); if (on) S.slot = { ...S.slot, checks: { ...S.slot.checks, live: { done: true, by: S.me.name } } }; return n; }
  if (t && method === 'PUT') { const n = change(t, body); S.tasks = S.tasks.map(x => x.id === b ? n : x); return n; }
  if (a === 'deliverables' && method === 'POST' && !b) { const n = file({ ...body, id: 'p-file', project_title: body.project_id ? PROJECT.title : null }); S.files = [n]; return n; }
  if (a === 'deliverables' && c === 'remarks') { const f = S.files.find(x => x.id === b), n = { id: `r${Date.now()}`, content: body.content, user_name: S.me.name, user_role: S.me.role, avatar_initials: S.me.avatar_initials, created_at: new Date().toISOString() }; if (f) f.remarks = [...f.remarks, n]; return n; }
  if (a === 'posting' && method === 'PUT') { S.slot = { ...S.slot, ...body, checks: { ...S.slot.checks, ...Object.fromEntries(Object.entries(body.checks || {}).map(([k, v]) => [k, { done: v, by: S.me.name }])) } }; return S.slot; }
  return {};
};

export const startPractice = (user) => {
  const me = { id: user.id, name: user.name, role: user.role, avatar_initials: user.avatar_initials, is_active: true, flat_rate: null };
  S = { me, shown: false, reel: ['Mocha cappuccino', 'Introduction video'].map((title, i) => ({ id: `p-reel${i}`, title, status: 'todo', posted: false, footage: null, was_shot: false, was_uploaded: false, kind: 'video', project_id: PROJECT.id, project_title: PROJECT.title, card_id: null, assigned_to: null, assignee_name: null, assignee_initials: null })), tasks: [], free: [], files: [], slot: { brand_id: BRAND.id, date: dayKey(new Date()), planned: true, status: 'planned', title: 'Winter menu reel', note: '', post_url: '', checks: {}, live: [] } };
  S.free = [task({ id: 'p-free', title: 'Customer review' }), task({ id: 'p-free2', title: 'Chef interview' })];
  setPractice(answer); tasksChanged();
};
export const endPractice = () => { if (!S) return; S = null; setPractice(null); setTimeout(tasksChanged, 60); };
// Put the made-up world in the state a step needs, so Back and Next always make sense
export const setWorld = (w) => {
  if (!S || !w) return;
  if (w.task) { const id = w.id || 'p-task', was = S.tasks.find(x => x.id === id), who = w.maya ? MAYA.id : S.me.id; if (!was) S.tasks = [task({ id, title: 'Winter menu reel', description: 'A 20 second reel of the new winter menu.', ...given(who) }), ...S.tasks]; if (S.tasks.find(x => x.id === id).status !== w.task) S.tasks = S.tasks.map(x => x.id === id ? change(x, { status: w.task }) : x); if ('link' in w) S.tasks = S.tasks.map(x => x.id === id ? { ...x, drive_link: w.link ? SAMPLE : null } : x); }
  if (w.file === true && !S.files.length) S.files = [file({ id: 'p-file', title: 'Winter menu reel', video_link: SAMPLE, status: 'draft' })];
  if (w.file === false) S.files = [];
  tasksChanged();
};
