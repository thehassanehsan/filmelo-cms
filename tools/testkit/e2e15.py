# The at-a-glance round: Home's task list, steps, by person, week, posts, posted, money, and old reports tables
import sys,json,subprocess; sys.path.insert(0,'/home/claude/ink'); from look import *
bad=0
def ok(n,c,x=''):
    global bad; bad+=not c; print('PASS' if c else 'FAIL',n,'' if c else str(x)[:220])
def sql(q): return subprocess.run(['psql','-h','localhost','-U','fm','fm','-Atqc',q],env={'PGPASSWORD':'fm'},capture_output=True,text=True).stdout.strip()
def req(m,p,d=None,r='admin'):
    try: return 200,json.load(u.build_opener(u.ProxyHandler({})).open(u.Request('http://localhost:5000/api'+p,json.dumps(d).encode() if d is not None else None,{'Authorization':'Bearer '+tk[r],'Content-Type':'application/json'},method=m)))
    except u.HTTPError as e: return e.code,json.load(e)
import urllib.error; u.HTTPError=urllib.error.HTTPError
U='http://localhost:5173'
# a leftover from an old month, and a card that promises more than it names
c=sql("select client_id from projects where client_id is not null and title='Project December' limit 1")
sql(f"insert into projects(title,client_id,orion_card,status) values('Project August','{c}','x-aug','active'); insert into tasks(title,project_id,orion_item,status,orion_last,orion_pos) select 'Old August cut',id,'old august cut','todo','',0 from projects where orion_card='x-aug'")
L=[t for t in get('/tasks') if t['title']=='Old August cut'][0]; ok('old unfinished work is marked',L['leftover'] is True); before=get('/dashboard/stats')['open_tasks']
req('PUT','/tasks/'+L['id'],dict(assigned_to=[x['id'] for x in get('/users') if x['name']=='Sara Malik'][0])); ok('given to someone, it counts again',[t for t in get('/tasks') if t['id']==L['id']][0]['leftover'] is False and get('/dashboard/stats')['open_tasks']==before+1); req('PUT','/tasks/'+L['id'],dict(assigned_to=None))
P=[p for p in get('/brands/progress') if p['total']]; ok('steps add up',all(p['todo']+p['doing']+p['review']+p['edited']==p['total']==len(p['list']) and p['posted']<=p['edited'] for p in P),P[:1])
sql("update projects set orion_planned=9 where title='Project December' and client_id='%s'"%c); ok('promised videos show',any(p['planned']==9 for p in get('/brands/progress'))); 
# money
o=get('/pay'); a=max(o,key=lambda p:p['owed']); ok('owed is there',a['owed']>0); ok('too much refused',req('POST','/pay/'+a['id'],dict(amount=a['owed']+1))[0]==400); ok('nothing refused',req('POST','/pay/'+a['id'],dict(amount=-5))[0]==400)
for r in ('professional','client'): ok(r+' cannot read pay',req('GET','/pay',None,r)[0]==403); ok(r+' cannot mark paid',req('POST','/pay/'+a['id'],dict(amount=1),r)[0]==403)
s,r=req('POST','/pay/'+a['id'],dict(amount=a['owed'])); ok('paid up',r['person']['owed']==0); ok('undo',req('DELETE','/pay/'+r['id'])[0]==200 and [p for p in get('/pay') if p['id']==a['id']][0]['owed']==a['owed'])
with sync_playwright() as pw:
    b=pw.chromium.launch()
    for look in ('classic','feed'):
        for ph in (0,1):
            for th in ('dark','light'):
                n=f'{look} {"phone" if ph else "desktop"} {th}: '; x=b.new_context(viewport=dict(width=360,height=740) if ph else dict(width=1440,height=900),is_mobile=bool(ph),has_touch=bool(ph)); x.add_init_script(f"localStorage.setItem('fm_style','{look}');localStorage.setItem('fm_tour','1');localStorage.setItem('fm_look','{th}');localStorage.setItem('fm_token','{tk['admin']}')"); g=x.new_page(); g.set_default_timeout(7000); g.on('pageerror',lambda e:ok(n+'page error',False,e))
                side=lambda w:ok(n+w+' no sideways',g.evaluate('document.documentElement.scrollWidth<=innerWidth'))
                g.goto(U+'/admin'); g.wait_for_selector('.flow-row' if not (look=='feed' and ph) else '.ig-now'); T=g.inner_text('body'); ok(n+'Tasks heading',g.locator('h2',has_text='Tasks').count()>=1); ok(n+'no pressing count','things need you' not in T); side('home')
                if look=='classic':
                    ok(n+'first line open',g.locator('.todo-head[aria-expanded=true]').count()==1); g.locator('.todo-head').nth(1).click(); g.wait_for_timeout(300); ok(n+'one at a time',g.locator('.todo-head[aria-expanded=true]').count()==1); g.locator('.flow-row').first.click(); ok(n+'videos under a brand',g.locator('.flow-more button').count()>0); side('open brand')
                g.goto(U+'/admin/tasks'); g.wait_for_selector('.who-col,.ig-row'); T=g.inner_text('body'); ok(n+'old month is not work','Old August cut' not in T); side('tasks')
                if look=='classic':
                    ok(n+'and is not shown','Left from earlier months' not in T); ok(n+'lanes',g.locator('.who-lanes').count()>=2); g.goto(U+'/admin/tasks?view=stage'); g.wait_for_selector('.by-person'); ok(n+'filter named',g.inner_text('.by-person h3').strip()=='Filter by person' and 'Sara' in g.inner_text('.by-person')); g.locator('.by-person button',has_text='Sara').click(); ok(n+'filter on',g.locator('.by-person [aria-pressed=true]').inner_text().strip()=='Sara'); side('stage')
                else: ok(n+'filter named',g.locator('text=Filter by person').count()==1)
                g.goto(U+'/admin/planner'); g.wait_for_selector('.wk'); ok(n+'week starts now',g.locator('.wk .is-today h3').inner_text().strip()=='Today'); side('week')
                g.goto(U+'/admin/posting'); g.wait_for_selector('.post-days'); d=g.locator('.post-days .has:not(.full)').last; d.click(); g.wait_for_timeout(200); h=g.locator('.post-day h1 strong').inner_text(); done,tot=map(int,h.split('/')); g.locator('.post-live[aria-pressed=false]').first.click(); g.wait_for_timeout(500); ok(n+'live counts at once',g.locator('.post-day h1 strong').inner_text()==f'{done+1}/{tot}',g.locator('.post-day h1 strong').inner_text()); ok(n+'moves to Posted',g.locator('.post-group.out .post').count()==done+1); side('posts'); g.locator('.post-live[aria-pressed=true]').last.click(); g.wait_for_timeout(600); ok(n+'can be undone',g.locator('.post-day h1 strong').inner_text()==h)
                g.locator('.post-top').first.click(); ok(n+'extras apart from live',g.locator('.checks').count()==1 and 'Post is live' not in g.inner_text('.checks')); g.goto(U+'/admin/posted'); g.wait_for_selector('.gone-brand li'); ok(n+'videos and days',g.locator('.gone-brand li time').count()>4); side('posted')
                g.goto(U+'/admin/work'); g.wait_for_selector('.bcard,.ig-brands a'); ok(n+'no ads',g.locator('text=/^Ads$/').count()==0); side('brands'); g.locator('.bcard-top,.ig-brands a',has_text='Example Grill').first.click(); g.wait_for_selector('.brand-page,.ig-profile'); g.wait_for_timeout(600); ok(n+'brand has its ads',g.locator('text=/^Ads$/').count()>=1)
                g.goto(U+'/admin/overview'); g.wait_for_selector('.owe li'); T=g.inner_text('.owe'); ok(n+'owed, not paid so far','You owe the team' in T and 'Paid so far' not in T); side('money'); x.close()
    # paying from the screen
    x=b.new_context(viewport=dict(width=1440,height=900)); x.add_init_script(f"localStorage.setItem('fm_style','classic');localStorage.setItem('fm_tour','1');localStorage.setItem('fm_token','{tk['admin']}')"); g=x.new_page(); g.goto(U+'/admin/overview'); g.wait_for_selector('.owe li'); g.locator('.owe li .btn').first.click(); g.locator('.modal .btn-primary').click(); g.wait_for_timeout(900); ok('marked as paid',g.get_by_text('Paid up',exact=True).count()==1); g.locator('.toast button',has_text='Undo').click(); g.wait_for_timeout(800); ok('and undone',g.get_by_text('Paid up',exact=True).count()==0)
    g.route('**/api/reports',lambda r:r.fulfill(status=500,body='{"error":"Something went wrong. Please try again."}',content_type='application/json')); g.goto(U+'/admin/reports'); g.wait_for_selector('text=Try again'); ok('reports say when they fail',True)
sql("delete from tasks where title='Old August cut'; delete from projects where orion_card='x-aug'; update projects set orion_planned=null")
print('failed',bad)
