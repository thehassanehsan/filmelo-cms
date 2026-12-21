cd /home/claude; bash reset.sh; python3 seed.py >/dev/null; python3 ink/posts_test.py >/dev/null 2>&1; python3 ink/fill.py >/dev/null; python3 ink/boardfill.py; python3 - <<'P'
import sys; sys.path.insert(0,'/home/claude/ink'); from look import *
pid=[x['id'] for x in get('/users') if x['name']=='Bilal Ahmed'][0]; u.build_opener(u.ProxyHandler({})).open(u.Request(f'http://localhost:5000/api/users/{pid}/rate',b'{"rate":1000}',{'Authorization':'Bearer '+tk['admin'],'Content-Type':'application/json'},method='PUT'))
P
PGPASSWORD=fm psql -h localhost -U fm fm -qc 'update users set film_next=false,tour_next=false' # tests start with both already seen
