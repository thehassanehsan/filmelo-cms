# Fresh test database that starts as the original 2026 version (with its old built-in admin), then upgrades
# to today's server. That is how the live site got here, and sec.py checks the upgrade is safe.
export PGPASSWORD=fm; pkill -f "^node index.js"; sleep 1
psql -h localhost -U fm fm -qc 'drop schema public cascade; create schema public' 2>/dev/null
if [ ! -d /tmp/oldbe/backend ]; then rm -rf /tmp/oldbe; git -C /home/claude/filmelo-cms worktree add -f /tmp/oldbe d7fbb46 >/dev/null 2>&1; (cd /tmp/oldbe/backend && npm install --silent >/dev/null 2>&1); fi
(cd /tmp/oldbe/backend; NO_PROXY=localhost DATABASE_URL=postgresql://fm:fm@localhost:5432/fm JWT_SECRET=test PORT=5000 timeout 6 node index.js >/tmp/old.log 2>&1)
setsid nohup bash /tmp/be.sh > /tmp/be.log 2>&1 & sleep 4
