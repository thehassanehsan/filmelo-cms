// Choosing what a client sees: which login, which project, which videos
const router = require('express').Router();
const { pool } = require('../db/schema');
const { auth, requireRole } = require('../middleware/auth');
const { fail, route } = require('../lib/http');
const { visible, person, canSeeProject, log } = require('../lib/access');
const portal = require('../lib/portal');
const { footage } = require('../lib/stages');

router.use(auth, requireRole('admin'));
const uuid = (v) => /^[0-9a-f-]{36}$/i.test(v || '');
const project = async (user, id) => {
  if (!uuid(id) || !(await canSeeProject(user, id))) fail(404, 'Project not found');
  return (await pool.query('SELECT p.id,p.title,p.client_id,(p.is_hidden OR COALESCE(c.is_hidden,false)) AS hidden,c.user_id AS own,c.company_name AS brand FROM projects p LEFT JOIN clients c ON c.id=p.client_id WHERE p.id=$1', [id])).rows[0];
};
// Client logins, the brand's own first. One that belongs to a hidden client stays hidden here too.
const logins = async (user, own) => (await pool.query(`SELECT u.id,u.name,(SELECT string_agg(c.company_name,', ' ORDER BY c.company_name) FROM clients c WHERE c.user_id=u.id AND ${visible(user, 'c')}) AS brands FROM users u WHERE u.role='client' AND u.is_active AND ${person(user)}
  AND (${user.sees_private ? 'TRUE' : 'NOT EXISTS (SELECT 1 FROM clients h WHERE h.user_id=u.id AND h.is_hidden)'}) ORDER BY u.id IS DISTINCT FROM $1,u.name`, [own])).rows.map(u => ({ ...u, own: u.id === own }));
const give = async (user, id) => {
  const p = await project(user, id), l = await logins(user, p.own), ids = l.map(x => x.id);
  const [v, t] = await Promise.all([
    pool.query('SELECT user_id FROM project_viewers WHERE project_id=$1 AND user_id=ANY($2)', [p.id, ids]).then(r => r.rows.map(x => x.user_id)),
    pool.query(`SELECT t.id,t.title,t.kind,t.status,(t.status='done' AND t.posted_at IS NOT NULL) AS posted,${footage()} AS footage,t.drive_link IS NOT NULL AS has_video,ARRAY(SELECT v.user_id FROM task_viewers v WHERE v.task_id=t.id AND v.user_id=ANY($2)) AS viewers FROM tasks t WHERE t.project_id=$1 ORDER BY t.kind DESC,t.orion_pos NULLS LAST,t.created_at`, [p.id, ids]).then(r => r.rows)]);
  return { project: { id: p.id, title: p.title, brand: p.brand }, logins: l, viewers: v, videos: t };
};
router.get('/:project', route(async (req, res) => res.json(await give(req.user, req.params.project))));
// { user_id, project: true|false } or { user_id, tasks: [ids], on }
router.put('/:project', route(async (req, res) => {
  const p = await project(req.user, req.params.project), who = req.body.user_id, l = (await logins(req.user, p.own)).find(x => x.id === who) || fail(400, 'Choose a client login');
  if (Array.isArray(req.body.tasks)) {
    const ids = req.body.tasks.filter(uuid).slice(0, 200);
    if (req.body.on === true) { // a video can't show without its project
      await pool.query('INSERT INTO project_viewers (project_id,user_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [p.id, who]);
      await pool.query('INSERT INTO task_viewers (task_id,user_id) SELECT id,$2 FROM tasks WHERE id=ANY($1) AND project_id=$3 ON CONFLICT DO NOTHING', [ids, who, p.id]);
    } else await pool.query('DELETE FROM task_viewers v USING tasks t WHERE t.id=v.task_id AND v.task_id=ANY($1) AND v.user_id=$2 AND t.project_id=$3', [ids, who, p.id]);
  } else if (req.body.project === true) await pool.query('INSERT INTO project_viewers (project_id,user_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [p.id, who]);
  else if (req.body.project === false) { // closing it takes its videos back too, so opening it again never shows an old choice by surprise
    await pool.query('DELETE FROM project_viewers WHERE project_id=$1 AND user_id=$2', [p.id, who]);
    await pool.query('DELETE FROM task_viewers v USING tasks t WHERE t.id=v.task_id AND t.project_id=$1 AND v.user_id=$2', [p.id, who]);
  } else fail(400, 'Nothing to change');
  await log(req.user, 'share_project', 'project', p.id, { title: `${p.title}, ${l.name}` }, !!p.hidden);
  await portal.settle();
  res.json(await give(req.user, p.id));
}));
module.exports = router;
