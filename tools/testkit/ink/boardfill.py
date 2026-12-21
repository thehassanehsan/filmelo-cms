import sys; sys.path.insert(0,'/home/claude/ink'); import json,urllib.request as u
A=json.load(open('/tmp/toks.json'))['admin']
def call(m,p,b=None): return json.load(u.build_opener(u.ProxyHandler({})).open(u.Request('http://localhost:5000/api'+p,json.dumps(b).encode() if b is not None else None,{'Authorization':'Bearer '+A,'Content-Type':'application/json'},method=m)))
U=[x['id'] for x in call('GET','/users') if x['role']=='professional']
have=[c['company_name'] for c in call('GET','/clients')]
for n in () if 'Corner Cafe' in have else ('Corner Cafe','Test Kitchen','Harbor Fish Bar'): call('POST','/clients',dict(company_name=n,industry='Restaurant',color=dict(zip(('Corner Cafe','Test Kitchen','Harbor Fish Bar'),('#7B6CF6','#E0457B','#3C7DD9')))[n]))
T=[dict(n='Shoot',c='#FF8A1F'),dict(n='Rush',c='#E5484D'),dict(n='Design',c='#22B8F0'),dict(n='Approved',c='#2FA35A')]
for i,l in enumerate(call('GET','/board')['lists']):
    for j,(t,k) in enumerate((('Project January',None),('Menu photo shoot','#E8C400'),('Ramadan offer ideas','#2FA35A'),('New logo','#F0509B'))):
        if (i+j)%3==2: continue
        c=call('POST','/board/cards',dict(title=t,list=l['key'])); p=f"/board/cards/{c['id']}"
        call('PUT',p,dict(color=k,labels=T[(i+j)%4:(i+j)%4+1+j%2],flag=[None,'waiting','stuck','star','urgent'][(i*2+j)%5],people=U[j%3:j%3+2],due_date=f'2026-12-{min(31,16+i+j*3)}'))
        if j==0: [call('POST',p+'/videos',dict(title=x,assigned_to=U[i%3])) for x in ('New year reel','Kitchen tour','Winter soup')]
        for x in ('Book the kitchen','Get the menu prices','Pick the music'): y=call('POST',p+'/checks',dict(text=x))
        call('PUT',f"{p}/checks/{y['check_list'][0]['id']}",dict(done=True)); call('POST',p+'/notes',dict(content='@Ayesha Khan the client wants this before Friday',mentions=U[:1]))
