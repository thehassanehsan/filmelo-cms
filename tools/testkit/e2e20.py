# Ad spend month by month, tapping a time, and renaming brands, cards and videos
import sys,json,subprocess,datetime; sys.path.insert(0,'/home/claude/ink'); from look import *
import urllib.error
bad=0
def ok(n,c,x=''):
    global bad; bad+=not c; print('PASS' if c else 'FAIL',n,'' if c else str(x)[:300])
def sql(q): return subprocess.run(['psql','-h','localhost','-U','fm','fm','-Atqc',q],env={'PGPASSWORD':'fm'},capture_output=True,text=True).stdout.strip()
def req(m,p,d=None,r='admin',t=None):
    try: return 200,json.load(u.build_opener(u.ProxyHandler({})).open(u.Request('http://localhost:5000/api'+p,json.dumps(d).encode() if d is not None else None,{'Authorization':'Bearer '+(t or tk[r]),'Content-Type':'application/json'},method=m)))
    except urllib.error.HTTPError as e: return e.code,json.load(e)
now=datetime.datetime.now(datetime.timezone.utc)+datetime.timedelta(hours=5); TD=now.strftime('%Y-%m-%d'); NM=now.strftime('%Y-%m'); K='ab'*32; C='https://trello.com/c/egrill12'
card=dict(id='c1',name='Project December',url=C,due=None,done=False,labels=[],comments=0,checklist=dict(done=1,total=3),items=[dict(name='First special',status='DONE'),dict(name='Winter menu',status='EDIT')])
def feed(ads,name='Example Grill House',c=card): return req('POST','/orion/feed',dict(v=2,brands=[dict(key='egrill',name=name,ig='egrill.demo',trello='Example',posting='Tue · Fri',deliver='',note='',flag='',site='',followers=1,picture='',project=dict(name=c['name'],url=C,done=1,total=3,items=c['items']),cards=[c],posts=[],ads=ads)],board=[dict(name='Example',cards=[c])]),t=K)
A=dict(budget=500,spentMonth=210,spentYesterday=9,active=['Winter reel'],verifiedAt=None,month=NM); H=[dict(month=f'2026-{m:02d}',spent=100+m*20) for m in range(3,12)]+[dict(month='bad',spent=5),dict(month='2026-02',spent=-4)]
s,r=feed({**A,'history':H}); ok('feed taken',s==200,r); G=lambda r='admin':[b for b in get('/brands',r) if b['id']==I][0]; I=sql("select id from brands where orion_key='egrill'")
m={x['month']:x for x in G()['ads']['months']}; ok('every past month kept, nonsense dropped',len(m)==10 and m['2026-03']['spent']==160 and m[NM]['spent']==210 and m[NM]['budget']==500,m); ok('team never sees ad money','ads' not in json.dumps(get('/brands','professional')))
feed({**A,'spentMonth':260}); m={x['month']:x for x in G()['ads']['months']}; ok('grows during the month, history stays',m[NM]['spent']==260 and len(m)==10); feed({**A,'spentMonth':0}); ok('an empty read wipes nothing',{x['month']:x for x in G()['ads']['months']}[NM]['spent']==260); feed({**A,'spentMonth':260,'history':H})
# names
cid=sql(f"select id from cards where orion_url='{C}'"); pid=sql(f"select project_id from cards where id='{cid}'"); vid=sql(f"select id from tasks where project_id='{pid}' and title='Winter menu'")
req('PUT','/brands/'+I,dict(name='Grill & Co')); req('PUT','/board/cards/'+cid,dict(title='Winter push')); req('PUT','/tasks/'+vid,dict(title='Winter menu, hero cut')); feed({**A,'history':H}); feed({**A,'history':H})
ok('brand name stays after Trello is read',G()['name']=='Grill & Co'); ok('card name stays, project too',sql(f"select title from cards where id='{cid}'")=='Winter push' and sql(f"select title from projects where id='{pid}'")=='Winter push'); ok('video name stays, not doubled',sql(f"select string_agg(title,'|' order by title) from tasks where project_id='{pid}' and kind='video'").count('Winter menu')==1 and sql(f"select title from tasks where id='{vid}'")=='Winter menu, hero cut'); ok('still this month’s project',NM[5:]!='12' or [p for p in get('/brands/progress') if p['brand_id']==I][0]['project']['id']==pid)
ok('team cannot rename',req('PUT','/brands/'+I,dict(name='x'),'professional')[0]==403 and req('PUT','/board/cards/'+cid,dict(title='x'),'professional')[0]==403); ok('needs a name',req('PUT','/brands/'+I,dict(name=' '))[0]==400)
c=sql(f"select client_id from brands where id='{I}'"); fz=[x for x in get('/users') if x['role']=='professional'][0]; s,h=req('POST','/shoots',dict(client_id=c,day=TD,start_time='07:00',place='MOTW style place',people=[fz['id']],videos=['Introduction'],project_id=pid))
if '--api' in sys.argv: print('failed',bad); sys.exit()
with sync_playwright() as pw:
    k=0
    for engine in ('chromium','webkit'):
        try: br=getattr(pw,engine).launch()
        except Exception as e: print('no',engine); continue
        for look in ('classic','feed'):
            for ph in (0,1):
                for th in ('dark','light'):
                    k+=1; n=f'{engine} {look} {"phone" if ph else "desktop"} {th}: '; sh=lambda w:(g.wait_for_timeout(450),g.screenshot(path=f'/home/claude/shots/r{k}_{w}.png'))
                    x=br.new_context(viewport=dict(width=360,height=740) if ph else dict(width=1440,height=900),is_mobile=bool(ph),has_touch=bool(ph)); x.add_init_script(f"localStorage.setItem('fm_style','{look}');localStorage.setItem('fm_tour','1');localStorage.setItem('fm_look','{th}');localStorage.setItem('fm_token','{tk['admin']}')"); g=x.new_page(); g.set_default_timeout(9000); g.on('pageerror',lambda e:ok(n+'page error',False,e))
                    side=lambda w:ok(n+w+' no sideways',g.evaluate('document.documentElement.scrollWidth<=innerWidth && ![...document.querySelectorAll(".modal")].some(m=>m.scrollWidth>m.clientWidth+1)'))
                    g.goto('http://localhost:5173/admin/shoots?shoot='+h['id']); g.wait_for_selector('.sv'); b=g.locator('.task-row .shoot-crew em').bounding_box(); ok(n+'name on one line',b['height']<34,b); g.locator('[data-row=Time] > button').click(); side('time'); g.locator('.time-pick').scroll_into_view_if_needed(); g.get_by_role('button',name='2 pm',exact=True).click(); g.get_by_role('button',name='2:30',exact=True).click(); sh('time'); g.get_by_role('button',name='Save 2:30 pm').click(); g.wait_for_timeout(700); ok(n+'time saved',get('/shoots/'+h['id'])['start_time']=='14:30' and '2:30 pm' in g.locator('[data-row=Time]').inner_text()); g.keyboard.press('Escape'); g.wait_for_timeout(300)
                    g.locator('[data-tour=add-shoot]').click(); g.wait_for_selector('.time-pick'); g.locator('.pick-brand').first.click(); g.get_by_role('button',name='9 am',exact=True).click(); ok(n+'new shoot: time chosen',g.locator('.time-pick [aria-pressed=true]').count()==2 and g.locator('input[type=time]').count()==0); side('new'); sh('new'); g.keyboard.press('Escape'); req('PUT','/shoots/'+h['id'],dict(start_time='07:00'))
                    g.goto('http://localhost:5173/admin/brands/'+I); q=g.locator('h1 .rename-pen'); q.wait_for(); sh('brand'); q.click(); g.locator('.rename-box input').fill(f'Grill {k}'); sh('rename'); g.get_by_role('button',name='Save name').click(); g.wait_for_timeout(700); ok(n+'brand renamed',f'Grill {k}' in g.locator('h1').first.inner_text() and G()['name']==f'Grill {k}'); 
                    if look=='classic' and not g.locator('.rename-text').count(): g.goto('http://localhost:5173/admin/brands/'+I+'?open=month')
                    g.locator('.rename-text').first.click(); was=g.locator('.rename-box input').input_value(); g.locator('.rename-box input').fill('Tmp name'); g.keyboard.press('Enter'); g.wait_for_timeout(700); ok(n+'project renamed','Tmp name' in [z for z in sql('select title from projects').split('\n')]); sql(f"update projects set title='{was}' where title='Tmp name'; update cards set title='{was}' where title='Tmp name'"); side('brand')
                    g.goto('http://localhost:5173/admin/trello'); g.wait_for_selector('.kc .rename-pen'); sh('board'); g.locator('.kc',has_text='Winter push').locator('.rename-pen').click(); g.locator('.rename-box input').fill(f'Winter push {k}'); g.get_by_role('button',name='Save name').click(); g.wait_for_timeout(700); ok(n+'card renamed on the board',g.locator('.kc-title',has_text=f'Winter push {k}').count()==1); req('PUT','/board/cards/'+cid,dict(title='Winter push')); side('board')
                    g.goto('http://localhost:5173/admin/tasks?task='+vid); g.wait_for_selector('.edit-pen'); sh('task'); side('task')
                    g.goto('http://localhost:5173/admin/ads'); g.wait_for_selector('.ads-past li'); side('ads'); sh('ads'); g.locator('.ads-list li',has_text=f'Grill {k}').locator('button').first.click(); g.wait_for_timeout(300); ok(n+'months together','$2,370' in g.locator('.ads-list .ads-all').first.inner_text(),g.locator('.ads-list .ads-all').first.inner_text()); side('ads open'); g.locator('.ads-list .ads-past').scroll_into_view_if_needed(); sh('past'); x.close()
print('failed',bad)
