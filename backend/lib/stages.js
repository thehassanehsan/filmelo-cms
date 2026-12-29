// A video is filmed before anyone edits it. Shot and Uploaded are "to do" plus one more fact, so pay, progress and Trello never change with them,
// the same way Posted is "done" plus one more fact.
const footage = (t = 't') => `CASE WHEN ${t}.status='todo' AND ${t}.kind<>'static' THEN CASE WHEN ${t}.uploaded_at IS NOT NULL THEN 'uploaded' WHEN ${t}.shot_at IS NOT NULL THEN 'shot' END END`;
const SETS = {
  todo: ['shot_at=NULL', 'uploaded_at=NULL'],
  shot: ['shot_at=COALESCE(shot_at,NOW())', 'uploaded_at=NULL'],
  uploaded: ['shot_at=COALESCE(shot_at,NOW())', 'uploaded_at=COALESCE(uploaded_at,NOW())'],
};
module.exports = { footage, SETS };
