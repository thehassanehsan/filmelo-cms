import sys,random,datetime as D; sys.path.insert(0,'/home/claude/ink'); from look import *
random.seed(4); O=u.build_opener(u.ProxyHandler({}))
def call(m,p,t,b=None):
    try:
        r=O.open(u.Request('http://localhost:5000/api'+p,json.dumps(b).encode() if b is not None else None,{'Authorization':'Bearer '+t,'Content-Type':'application/json'},method=m)); return r.status,json.load(r)
    except u.HTTPError as e: return e.code,e.read().decode()[:100]
ok=lambda n,c,x='':print('PASS' if c else 'FAIL',n,'' if c else x)
T='ab'*32; now=D.datetime(2026,12,18,9)
CAP=['Our lamb chops rest overnight in house spices, then go straight over charcoal.\n\nServed with fresh naan and green chutney.\nDine in or order online.\n\n#halal #dinner','Two friends drove three hours for one plate of biryani. We asked if it was worth it.','Weekend brunch is back, and the table is already set','Winter drinks have landed ☕ Come try all four','How a Friday night looks from inside the kitchen','Meet the person who makes every dessert by hand']
rows=[]
for a in ('egrill','dental','newb','solo'):
    for i in range(38):
        at=now-D.timedelta(days=i*1.9+random.random()*2)
        rows.append(dict(id=f'{a}{i}',account=a+'.demo',platform='instagram',type=random.choice(['Reel','Reel','Reel','Post','Carousel']),caption=CAP[i%6],url=f'https://www.instagram.com/reel/C{a}{i}/',picture='',posted_at=at.isoformat()+'Z',fetched_at=f'2026-12-19T01:00:{i:02d}Z',stats=dict(views=int(random.lognormvariate(8,1)),reach=900+i,likes=40+i,shares=i,saves=3,follows=1,junk=9)))
ok('stranger cannot read progress',call('GET','/orion/posts','cd'*32)[0]==403); ok('stranger cannot send',call('POST','/orion/posts','cd'*32,dict(posts=rows))[0]==403); ok('signed-in person cannot send',call('POST','/orion/posts',tk['admin'],dict(posts=rows))[0] in (401,403,404))
call('POST','/orion/feed','cd'*32,{}) # leaves a waiting request, harmless
s,r=call('GET','/orion/posts',T); print('since',r)
rows.append(dict(id='x1',account='not.a.team.brand',type='Reel',caption='private other account',posted_at='2026-12-18T09:00:00Z',fetched_at='2026-12-19T01:00:00Z'))
s,r=call('POST','/orion/posts',T,dict(posts=rows)); ok('library takes team posts only',r.get('posts')==152,r)
ok('progress is remembered',call('GET','/orion/posts',T)[1]['since']=='2026-12-19T01:00:37.000Z')
s,r=call('GET','/posts',tk['admin']); n=sum(b['posts'] for b in r['brands']); ok('admin sees all brands',n==152,n); ok('newest month first',r['month']=='2026-12',r['month']); ok('only that month',all(p['day'][:7]=='2026-12' for p in r['posts'])); ok('junk numbers dropped','junk' not in r['posts'][0]['stats']); ok('other account left out','private other' not in json.dumps(r))
priv=[b for b in r['brands'] if b['name']=='Solo Services'][0]['id']
s,p=call('GET','/posts',tk['professional']); ok('private brand hidden from the team',priv not in json.dumps(p) and 'Solo' not in json.dumps(p)); ok('asking for it by id is refused',call('GET','/posts?brand='+priv,tk['professional'])[0]==404); ok('clients cannot open it',call('GET','/posts',tk['client'])[0]==403); ok('signed out cannot',call('GET','/posts','x')[0]==401)
ok('search is not a pattern',len(call('GET','/posts?q=%25',tk['admin'])[1]['posts'])==0); f=call('GET','/posts?q=lamb',tk['admin'])[1]['posts']; ok('search looks in every month',len({x['day'][:7] for x in f})>1)
ok('bad month is safe',call('GET',"/posts?month=2026-99';drop",tk['admin'])[0]==200); ok('bad brand is safe',call('GET',"/posts?brand=zzz",tk['admin'])[0]==404)
one=dict(rows[0],caption=rows[0]['caption'][:50],stats=dict(views=99999),fetched_at='2026-12-19T02:00:00Z'); call('POST','/orion/posts',T,dict(posts=[one])); r=call('GET','/posts',tk['admin'])[1]; m=[x for x in r['posts'] if x['stats'].get('views')==99999]
ok('numbers update, no doubles, longer caption kept',len(m)==1 and len(m[0]['caption'])==len(rows[0]['caption']) and m[0]['stats']['likes']==40,m)
call('POST','/orion/posts',T,dict(posts=[dict(rows[1],id='half',caption='cut \ud83d')])); ok('half emoji accepted',call('GET','/posts?q=cut',tk['admin'])[1]['posts'][0]['caption'].strip()=='cut')
