# Static posts read from Instagram, chosen as made by Filmelo
import sys,json,subprocess; sys.path.insert(0,'/home/claude/ink'); from look import *
import urllib.error
bad=0
def ok(n,c,x=''):
    global bad; bad+=not c; print('PASS' if c else 'FAIL',n,'' if c else str(x)[:300])
def sql(q): return subprocess.run(['psql','-h','localhost','-U','fm','fm','-Atqc',q],env={'PGPASSWORD':'fm'},capture_output=True,text=True).stdout.strip()
def req(m,p,d=None,r='admin'):
    try: return 200,json.load(u.build_opener(u.ProxyHandler({})).open(u.Request('http://localhost:5000/api'+p,json.dumps(d).encode() if d is not None else None,{'Authorization':'Bearer '+tk[r],'Content-Type':'application/json'},method=m)))
    except urllib.error.HTTPError as e: return e.code,json.load(e)
i=sql("select brand_id from posts where type in ('Post','Carousel') group by 1 order by count(*) desc limit 1"); B=[b for b in get('/brands') if b['id']==i][0]; S='/posts/statics?brand='+i; l=get(S)
ok('only pictures and carousels',l and all(p['type'] in ('Post','Carousel') for p in l) and len(l)==int(sql(f"select count(*) from posts where brand_id='{i}' and type in ('Post','Carousel')"))); ok('admins only',req('GET',S,None,'professional')[0]==403 and req('POST','/posts/statics',dict(brand=i,ids=[l[0]['id']],on=True),'professional')[0]==403 and req('GET',S,None,'client')[0]==403)
owe=json.dumps(get('/pay')); p=l[0]; s,n=req('POST','/posts/statics',dict(brand=i,ids=[p['id']],on=True)); q=[x for x in n if x['id']==p['id']][0]; t=[x for x in get('/tasks') if x['id']==q['task_id']][0]
ok('becomes a finished, posted static post',t['kind']=='static' and t['posted'] and t['posted_on']==p['day'] and t['post']['id']==p['id'] and t['client_id']==B['client_id'],t); ok('on the project of its month',__import__('datetime').date.fromisoformat(p['day']).strftime('%B') in t['project_title'] or t['project_title'].lower()[:11]==('project '+__import__('datetime').date.fromisoformat(p['day']).strftime('%b')).lower(),t['project_title']); ok('nobody’s pay moves',json.dumps(get('/pay'))==owe); req('POST','/posts/statics',dict(brand=i,ids=[p['id']],on=True)); ok('twice is once',sql(f"select count(*) from tasks where post_id='{p['id']}'")=='1')
v=sql(f"select id from posts where brand_id='{i}' and type='Reel' limit 1"); o=sql(f"select id from posts where brand_id<>'{i}' and type='Post' limit 1"); c0=sql('select count(*) from tasks'); req('POST','/posts/statics',dict(brand=i,ids=[v,o],on=True)); ok('never a reel or another brand’s',sql('select count(*) from tasks')==c0)
np=int(sql('select count(*) from projects')); s,n=req('POST','/posts/statics',dict(brand=i,ids=[x['id'] for x in l],on=True)); ok('all at once',all(x['task_id'] for x in n)); ms={x['day'][:7] for x in l}; ok('at most one new project a month',int(sql('select count(*) from projects'))-np<=len(ms) and int(sql(f"select count(*) from (select title from projects where client_id='{B['client_id']}' and archived_at is null group by title having count(*)>1) x"))==0)
s,n=req('POST','/posts/statics',dict(brand=i,ids=[x['id'] for x in l],on=False)); ok('and back',not any(x['task_id'] for x in n) and sql("select count(*) from tasks where from_post")=='0')
with sync_playwright() as pw:
    br=pw.chromium.launch(); k=0
    for look in ('classic','feed'):
        for ph in (0,1):
            for th in ('dark','light'):
                k+=1; n=f'{look} {ph} {th}: '; x=br.new_context(viewport=dict(width=360,height=740) if ph else dict(width=1440,height=900),is_mobile=bool(ph),has_touch=bool(ph)); x.add_init_script(f"localStorage.setItem('fm_style','{look}');localStorage.setItem('fm_tour','1');localStorage.setItem('fm_look','{th}');localStorage.setItem('fm_token','{tk['admin']}')"); g=x.new_page(); g.set_default_timeout(8000); g.on('pageerror',lambda e:ok(n+'page error',False,e))
                g.goto(f'http://localhost:5173/admin/brands/{i}?open=statics'); g.wait_for_selector('.made-by li'); g.wait_for_timeout(500); a=g.locator('.made-by li button').first; a.click(); g.wait_for_selector('.made-by li.on'); g.wait_for_timeout(700); ok(n+'chosen',g.locator('.made-by li.on').count()==1); ok(n+'no sideways',g.evaluate('document.documentElement.scrollWidth<=innerWidth')); g.locator('.made-by').scroll_into_view_if_needed(); g.screenshot(path=f'/home/claude/shots/m{k}.png'); ok(n+'also in the list above',g.locator('.vid.st-posted,.ig-grid .s-posted').count()>=1); g.locator('.made-by li.on button').click(); g.wait_for_timeout(800); ok(n+'taken off',g.locator('.made-by li.on').count()==0); x.close()
print('failed',bad)
