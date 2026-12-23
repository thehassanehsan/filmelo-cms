// What a client sees of the work itself. Nothing shows until an admin picks the login, the project and the video.
// The video plays for them only once it is completed; before that they just see that it's being made.
const { pool } = require('../db/schema');
const { notify } = require('./access');
const drive = require('./drivefiles');

// SQL: this login was given this video, inside a project it was given too
const given = (user, t = 't') => `EXISTS (SELECT 1 FROM task_viewers tv JOIN project_viewers pv ON pv.project_id=${t}.project_id AND pv.user_id=tv.user_id WHERE tv.task_id=${t}.id AND tv.user_id='${user.id}')`;
const finished = (t = 't') => `(${t}.status='done' AND ${t}.drive_link IS NOT NULL)`;

// A finished video with a Drive link is a file by itself. The file reads its name and link from the task, so there is only ever one copy.
const addFiles = () => pool.query(`INSERT INTO deliverables (title,client_id,project_id,video_link,status,created_by,task_id,created_at) SELECT t.title,p.client_id,t.project_id,t.drive_link,'final',t.assigned_to,t.id,COALESCE(t.completed_at,NOW())
  FROM tasks t LEFT JOIN projects p ON p.id=t.project_id WHERE ${finished()} AND NOT EXISTS (SELECT 1 FROM deliverables d WHERE d.task_id=t.id) ON CONFLICT DO NOTHING`);

// Tells each client once per video, and once for several together
const tellReady = async () => {
  const r = await pool.query(`UPDATE task_viewers v SET told=true FROM tasks t JOIN projects p ON p.id=t.project_id JOIN project_viewers pv ON pv.project_id=p.id
    WHERE t.id=v.task_id AND pv.user_id=v.user_id AND NOT v.told AND ${finished()} AND NOT COALESCE(p.is_hidden,false) RETURNING v.user_id,t.title`);
  const by = new Map(); for (const x of r.rows) by.set(x.user_id, [...(by.get(x.user_id) || []), x.title]);
  for (const [id, l] of by) await notify(id, l.length === 1 ? 'A video is ready to watch' : `${l.length} videos are ready to watch`, l.slice(0, 4).join(', ') + (l.length > 4 ? ' and more' : ''), 'deliverable', 'projects');
};
// After anything that can finish a video: file it, then tell the client
const settle = async () => { try { await addFiles(); await tellReady(); } catch (e) { console.error('Client portal:', e.message); } };

// Whether people without a Google login can watch it. Asked in the background, because Drive can be slow.
const look = async (id, link) => {
  const open = await drive.isOpen(drive.idFrom(link));
  if (open !== null) await pool.query('UPDATE tasks SET drive_open=$2 WHERE id=$1 AND drive_link=$3', [id, open, link]);
  return open;
};
module.exports = { given, finished, addFiles, settle, look };
