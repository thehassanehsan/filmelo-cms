# Test kit

Everything used to check Filmelo before publishing. The scripts expect to sit in `/home/claude`
(and `/home/claude/ink`), next to the project at `/home/claude/filmelo-cms`.

## Set up once per session

```
cp -r /home/claude/filmelo-cms/tools/testkit/* /home/claude/
cp /home/claude/be.sh /tmp/be.sh
pip install playwright pillow --break-system-packages && python3 -m playwright install chromium
# Postgres: a database "fm", user "fm", password "fm", on localhost
service postgresql start
sudo -u postgres psql -c "create user fm with password 'fm' superuser" -c "create database fm owner fm"
(cd filmelo-cms/backend && npm install) && (cd filmelo-cms/frontend && npm install)
cd filmelo-cms/frontend && VITE_API_URL=http://localhost:5000/api setsid nohup npx vite --port 5173 >/tmp/vite.log 2>&1 &
```

The local server uses its own setup code (`local-test-setup`), never the real one.

## Run

- `bash reset.sh`: empty database, upgraded from the original version. Run before `e2e2.py` and `sec.py`.
- `bash prep.sh`: empty database plus made-up people, brands, tasks and posts. Run before the others.
- `e2e2.py` (everything, 470 checks), `sec.py` (security, 225 checks), `e2e6`–`e2e9` (looks, pay moment,
  messages), `e2e10.py` (every tutorial), `e2e11.py` (Work done, music, battle, character), `e2e12.py`
  (master volume), `e2e13.py` (activity), `e2e14.py` (opening film and switches).
- `e2e17.py` (Drive links, client choices, linking posts), `ink/axe_video.py` (run after `e2e17.py --api`).
- `e2e18.py` (shoots, Shot and Uploaded, mentions, ads), `ink/axe_shoots.py` (run after `e2e18.py --api`).
- `e2e19.py` (static posts chosen from Instagram).
- `e2e20.py` (ad months, time slots, renaming).
- `ink/axe.py`, `ink/axe_new.py`: accessibility and contrast. `ink/f5.py`, `ink/f6.py`: screenshots.

`ink/wdload.py` and `e2e11.py` load a private Work done list from `/home/claude/private/work-list.json`.
It isn't in this repository; any list in the same shape works.
