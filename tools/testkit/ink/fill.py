import sys; sys.path.insert(0,'/home/claude/ink'); from look import *
import datetime as D
A=tk['admin']
def put(p,b): u.build_opener(u.ProxyHandler({})).open(u.Request('http://localhost:5000/api'+p,json.dumps(b).encode(),{'Authorization':'Bearer '+A,'Content-Type':'application/json'},method='PUT'))
pp=[x['id'] for x in get('/users') if x['role']=='professional']; n=0
for t in get('/tasks'):
    n+=1
    if n%7==0: continue
    put('/tasks/'+t['id'],dict(assigned_to=pp[hash(t['client_name'])%3 if n%3 else n%len(pp)],due_date=str(D.date.today()+D.timedelta(days=n%11-2))))
print(n)
