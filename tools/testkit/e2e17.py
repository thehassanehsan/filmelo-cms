# Drive links on tasks, Files, choosing what a client sees, and linking a video to its post
import sys,json,subprocess,datetime; sys.path.insert(0,'/home/claude/ink'); from look import *
import urllib.error
bad=0
def ok(n,c,x=''):
    global bad; bad+=not c; print('PASS' if c else 'FAIL',n,'' if c else str(x)[:300])
def sql(q): return subprocess.run(['psql','-h','localhost','-U','fm','fm','-Atqc',q],env={'PGPASSWORD':'fm'},capture_output=True,text=True).stdout.strip()
def req(m,p,d=None,r='admin',team=False):
    try: return 200,json.load(u.build_opener(u.ProxyHandler({})).open(u.Request('http://localhost:5000/api'+p,json.dumps(d).encode() if d is not None else None,{'Authorization':'Bearer '+tk[r],'Content-Type':'application/json',**({'X-View-As':'team'} if team else {})},method=m)))
    except urllib.error.HTTPError as e: return e.code,json.load(e)
P='professional'; U='http://localhost:5173'; L='https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz012345/view?usp=sharing'
now=datetime.datetime.utcnow()+datetime.timedelta(hours=5); D=lambda n:(now-datetime.timedelta(days=n)).strftime('%Y-%m-%d')
me=get('/auth/me','client'); me=me.get('user',me); C=me['id']
B=[b for b in get('/brands') if b['name']=='Corner Cafe'][0]; sql(f"delete from posts where brand_id='{B['id']}'"); sql(f"delete from posting where brand_id='{B['id']}'")
s,p=req('POST','/projects',dict(title='Project December',client_id=B['client_id'],videos=['Nihari','Biryani reel','Chef secret'],statics=['Menu card'])); T={t['title']:t['id'] for t in get('/tasks') if t['project_id']==p['id']}; N,R,S=T['Nihari'],T['Biryani reel'],T['Chef secret']
print('own login of the brand:',sql(f"select user_id from clients where id='{B['client_id']}'")==C)
# links
for bad_l,why in (('https://example.com/file/d/1AbCdEfGhIjKlMnOpQrStUv','other site'),('javascript:alert(1)','script'),('https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUv','folder'),('https://drive.google.com.evil.com/file/d/1AbCdEfGhIjKlMnOpQrStUv','look-alike'),('hello','words')): ok('refuses '+why,req('PUT','/tasks/'+N,dict(drive_link=bad_l))[0]==400)
req('POST',f'/tasks/{N}/take',None,P); s,t=req('PUT','/tasks/'+N,dict(drive_link=L),P); ok('editor pastes the link',s==200 and t['drive_link']==L,t)
ok('not on someone else’s',req('PUT','/tasks/'+R,dict(drive_link=L),P)[0]==404); files=lambda r='admin':[f for f in get('/deliverables',r) if f.get('task_id')]
ok('not in Files before it is completed',not files()); ok('on its card',[v for v in req('GET','/board/cards/'+[c for l in get('/board')['lists'] for c in l['cards'] if c['project_id']==p['id']][0]['id'])[1]['video_list'] if v['id']==N][0]['drive_link']==L)
# client portal
cp=lambda:[x for x in get('/projects','client') if x['id']==p['id']]
seen0=cp(); ok('client sees nothing until chosen',not seen0,seen0)
ok('team and client cannot choose',req('GET','/portal/'+p['id'],None,P)[0]==403 and req('PUT','/portal/'+p['id'],dict(user_id=C,project=True),'client')[0]==403)
s,d=req('PUT','/portal/'+p['id'],dict(user_id=C,project=True)); ok('project on',s==200 and C in d['viewers'],d); c=cp(); ok('project shows, no videos yet',c and c[0]['videos']==[],c); ok('nothing internal in it',not [k for k in c[0] if k.startswith('orion') or k in('notes','budget','spent','drive_link','created_by')],list(c[0]))
req('PUT','/portal/'+p['id'],dict(user_id=C,tasks=[N,R],on=True)); v={x['title']:x for x in cp()[0]['videos']}; ok('only the two chosen',sorted(v)==['Biryani reel','Nihari'],v); ok('no link while it is being made',v['Nihari']['video_link'] is None and v['Nihari']['stage']=='making' and L not in json.dumps(get('/projects','client')))
ok('nor in their files',not files('client')); n0=len([x for x in get('/notifications','client') if 'ready to watch' in x['title']])
req('PUT','/tasks/'+N,dict(status='done')); f=files(); ok('completed: in Files',len(f)==1 and f[0]['title']=='Nihari' and f[0]['client_name']=='Corner Cafe' and f[0]['video_link']==L,f)
v={x['title']:x for x in cp()[0]['videos']}; ok('client can watch it',v['Nihari']['video_link']==L and v['Nihari']['stage']=='ready' and len(files('client'))==1); ok('and was told once',len([x for x in get('/notifications','client') if 'ready to watch' in x['title']])==n0+1)
req('PUT','/tasks/'+N,dict(status='in_progress')); ok('back to underway hides it again',not files() and not files('client')); req('PUT','/tasks/'+N,dict(status='done',title='Nihari final')); ok('name follows the task, one file only',[x['title'] for x in files()]==['Nihari final'] and len([x for x in get('/notifications','client') if 'ready to watch' in x['title']])==n0+1); req('PUT','/tasks/'+N,dict(title='Nihari'))
s,r=req('POST',f"/deliverables/{f[0]['id']}/remarks",dict(content='Lovely'),'client'); ok('client can answer',s==200,r); ok('file cannot be changed or deleted apart from its task',req('PUT','/deliverables/'+f[0]['id'],dict(title='x'))[0]==400 and req('DELETE','/deliverables/'+f[0]['id'])[0]==400)
req('PUT','/tasks/'+S,dict(status='done',drive_link=L.replace('1Ab','1Xb'))); fs=[x for x in files() if x['title']=='Chef secret'][0]; ok('a video not chosen stays closed, even by its address',req('GET','/deliverables/'+fs['id'],None,'client')[0]==404 and 'Chef secret' not in json.dumps(get('/projects','client'))+json.dumps(get('/deliverables','client')))
req('PUT','/portal/'+p['id'],dict(user_id=C,project=False)); ok('switched off: all gone',not cp() and not files('client') and req('GET','/deliverables/'+f[0]['id'],None,'client')[0]==404); req('PUT','/portal/'+p['id'],dict(user_id=C,project=True)); ok('on again brings no old choice',cp()[0]['videos']==[]); req('PUT','/portal/'+p['id'],dict(user_id=C,tasks=[N,R],on=True))
ok('only real client logins',req('PUT','/portal/'+p['id'],dict(user_id=[x['id'] for x in get('/users') if x['role']==P][0],project=True))[0]==400)
hp=sql("select p.id from projects p join clients c on c.id=p.client_id where c.is_hidden limit 1"); ok('hidden project cannot be opened by other admins',req('GET','/portal/'+hp,team=True)[0]==404 and req('GET','/portal/'+hp)[0]==200,hp)
# posts
def post(day,cap,i,h='10:00'): return sql(f"insert into posts (brand_id,orion_id,posted_on,posted_at,platform,type,caption,url) values ('{B['id']}','{i}','{day}','{day} {h}+05','instagram','Reel','{cap}','https://www.instagram.com/reel/{i}/') returning id")
p1=post(D(1),'Slow cooked nihari for a cold night','t1'); p2=post(D(3),'Weekend offers','t2'); p3=post(D(3),'Another one','t3'); oth=sql(f"select id from posts where brand_id<>'{B['id']}' limit 1")
day=lambda d:[x for x in get(f'/posting?from={d}&days=1')['slots'] if x['brand_id']==B['id']]
ok('three free posts',len(get('/posts/free?brand='+B['id']))==3); ok('team cannot link',req('PUT',f'/tasks/{N}/post',dict(post_id=p1),P)[0]==403); ok('not another brand’s post',req('PUT',f'/tasks/{N}/post',dict(post_id=oth))[0]==404); ok('no day to come',req('PUT',f'/tasks/{N}/post',dict(date=D(-3)))[0]==400)
s,t=req('PUT',f'/tasks/{N}/post',dict(post_id=p1)); ok('1. card: posted that day',s==200 and t['posted'] and t['posted_on']==D(1) and t['post']['id']==p1,t); q=day(D(1)); ok('2. calendar: ticked with its name',q and q[0]['checks']['live']['done'] and [v['title'] for v in q[0]['videos']]==['Nihari'],q)
g=lambda i:[x for x in get(f"/posts?brand={B['id']}&month={D(1)[:7]}")['posts']+get(f"/posts?brand={B['id']}&month={D(3)[:7]}")['posts'] if x['id']==i][0]; ok('3. posted list: its name and card',g(p1)['alias']=='Nihari' and g(p1)['task_id']==N,g(p1)); ok('client sees when it went out',[x for x in cp()[0]['videos'] if x['title']=='Nihari'][0]['stage']=='posted')
ok('one post, one video',req('PUT',f'/tasks/{R}/post',dict(post_id=p1))[0]==409); ok('no longer offered',N not in [x['id'] for x in get('/tasks/made?brand='+B['id'])] and len(get('/posts/free?brand='+B['id']))==2)
s,t=req('PUT',f'/tasks/{R}/post',dict(date=D(3))); ok('a day with two posts: day only',s==200 and t['posted_on']==D(3) and t['post'] is None and t['status']=='done',t); s,t=req('PUT',f'/tasks/{R}/post',dict(post_id=p2)); ok('then the exact one',t['post']['id']==p2)
s,t=req('PUT',f'/tasks/{R}/post',{}); ok('not this one: back to completed',t['status']=='done' and not t['posted'] and t['posted_on'] is None and g(p2)['task_id'] is None,t)
s,t=req('PUT',f'/tasks/{R}/post',dict(date=D(5))); q=day(D(5)); ok('a day without Instagram gets ticked',q and q[0]['checks']['live']['done'] and q[0]['videos'][0]['title']=='Biryani reel',q); k=[x for x in get('/posts?month='+D(5)[:7])['ticked'] if x['brand_id']==B['id'] and x['day']==D(5)]; ok('and shows under Posted',k and k[0]['alias']=='Biryani reel' and k[0]['task_id']==R,k)
req('PUT','/tasks/'+R,dict(status='in_progress')); ok('reopened: no longer posted anywhere',not day(D(5))[0]['videos']); req('PUT','/tasks/'+R,dict(status='todo'))
s,t=req('PUT',f'/tasks/{N}/post',dict(post_id=p1)); ok('same link twice is fine',s==200); late=post(D(2),'Late one','t9','01:30'); ok('late night is the team’s own day',[x for x in get('/posts/free?brand='+B['id']) if x['id']==late][0]['day']==D(2)); sql(f"delete from posts where id='{late}'")
req('PUT','/tasks/'+S,dict(drive_link='',status='todo'))
if '--api' in sys.argv: print('failed',bad); sys.exit()
with sync_playwright() as pw:
    br=pw.chromium.launch(); k=0
    for look in ('classic','feed'):
        for ph in (0,1):
            for th in ('dark','light'):
                k+=1; n=f'{look} {"phone" if ph else "desktop"} {th}: '; sh=lambda w:g.screenshot(path=f'/home/claude/shots/v{k}_{w}.png')
                def page(role):
                    x=br.new_context(viewport=dict(width=360,height=740) if ph else dict(width=1440,height=900),is_mobile=bool(ph),has_touch=bool(ph)); x.add_init_script(f"localStorage.setItem('fm_style','{look}');localStorage.setItem('fm_tour','1');localStorage.setItem('fm_look','{th}');localStorage.setItem('fm_token','{tk[role]}')"); x.route('**/drive.google.com/**',lambda r:r.fulfill(status=200,content_type='text/html',body='<body style="margin:0;background:#234;color:#fff;font:30px sans-serif;display:grid;place-items:center;height:100vh">video</body>')); g=x.new_page(); g.set_default_timeout(8000); g.on('pageerror',lambda e:ok(n+'page error',False,e)); return x,g
                side=lambda w:ok(n+w+' no sideways',g.evaluate('document.documentElement.scrollWidth<=innerWidth && ![...document.querySelectorAll(".modal")].some(m=>m.scrollWidth>m.clientWidth+1)'))
                req('PUT','/tasks/'+N,dict(status='in_progress',drive_link='')); req('PUT','/portal/'+p['id'],dict(user_id=C,project=False))
                x,g=page(P); g.goto(U+f'/professional/tasks?task={N}'); g.wait_for_selector('.task-video'); side('task'); sh('empty'); g.get_by_label('Google Drive link').fill(L); g.locator('.task-video').get_by_role('button',name='Save').click(); g.wait_for_selector('.drive-video iframe'); ok(n+'plays on the task','/preview' in g.locator('.drive-video iframe').get_attribute('src')); ok(n+'team has no client row',g.locator('[data-row=Client]').count()==0); side('task with video'); x.close()
                x,g=page('admin'); g.goto(U+f'/admin/tasks?task={N}'); g.wait_for_selector('.drive-video'); g.locator('.stagebar button',has_text='Completed').click(); g.wait_for_timeout(900)
                g.locator('[data-row=Client] > button').click(); g.wait_for_selector('[data-row=Client] .pick'); g.locator('[data-row=Client] .pick').first.click(); g.wait_for_timeout(500)
                if g.get_by_role('button',name='Confirm').count(): g.get_by_role('button',name='Confirm').click(); g.wait_for_timeout(500)
                ok(n+'client chosen','can see it' in g.locator('[data-row=Client]').inner_text(),g.locator('[data-row=Client]').inner_text()); side('client row'); sh('client')
                g.locator('[data-row=Posted] > button').click(); g.wait_for_selector('.post-pick li'); ok(n+'best guess first','Looks like it' in g.locator('.post-pick li').first.inner_text()); side('post row'); g.locator('[data-row=Posted]').scroll_into_view_if_needed(); sh('post'); g.locator('.post-pick li button').first.click(); g.wait_for_timeout(900); ok(n+'posted now',g.locator('.stagebar .st-posted[aria-pressed=true]').count()==1)
                g.locator('[data-row=Posted] > button').click(); g.get_by_role('link',name='See it on the calendar').click(); g.wait_for_selector('.post-week .post'); ok(n+'calendar shows its name',g.locator('.post',has_text='Corner Cafe').filter(has_text='Nihari').count()==1); side('calendar'); sh('calendar')
                g.goto(U+'/admin/posted'); g.wait_for_selector('.gone-brand'); ok(n+'posted list shows it',g.locator('.gone-brand li',has_text='Nihari').count()==1 or D(1)[:7]!=D(0)[:7]); g.locator('.gone-brand li button',has_text='Nihari').first.click(); g.wait_for_selector('.post-sheet .video-chip'); side('post sheet'); sh('sheet')
                g.locator('.post-sheet').get_by_role('button',name='Not this one').click(); g.wait_for_selector('.video-pick .pick'); side('pick a video'); sh('pick'); g.locator('.video-pick .pick',has_text='Nihari').click(); g.wait_for_selector('.post-sheet .video-chip'); g.locator('.post-sheet .video-chip').click(); g.wait_for_selector('.task-video'); ok(n+'back to its card',True)
                cid=[c for l in get('/board')['lists'] for c in l['cards'] if c['project_id']==p['id']][0]['id']; g.goto(U+f'/admin/trello?card={cid}'); g.wait_for_selector('.portal-list'); ok(n+'one shown',g.locator('.portal-list [aria-pressed=true]').count()==1); g.locator('.portal-list button',has_text='Biryani reel').click(); g.wait_for_timeout(600); ok(n+'two shown',g.locator('.portal-list [aria-pressed=true]').count()==2); g.get_by_label('Watch Nihari').click(); g.wait_for_selector('.vid-open .drive-video'); side('card'); sh('card'); g.locator('.portal').scroll_into_view_if_needed(); sh('portal')
                g.goto(U+'/admin/deliverables'); g.wait_for_selector('.deliverable-card'); ok(n+'in Files',g.locator('.deliverable-card',has_text='Nihari').get_by_role('button',name='Open its task').count()==1); side('files'); sh('files')
                g.goto(U+f"/admin/brands/{B['id']}"); g.wait_for_selector('.which,.ig-chips,.ig-grid'); (g.locator('.which button,.ig-chips button',has_text='Project December').first.click() if g.locator('.which button,.ig-chips button',has_text='Project December').count() else None); g.get_by_role('button',name='What the client sees').click(); g.wait_for_selector('.portal-list'); side('brand portal'); sh('brand'); x.close()
                if look=='classic':
                    x,g=page('client'); g.goto(U+'/client/projects'); g.wait_for_selector('.cv-tile'); side('client projects'); ok(n+'client: two videos',g.locator('.cv-tile').count()==2); sh('cp'); g.locator('.cv-tile button:not(:disabled)').click(); g.wait_for_selector('.modal .drive-video'); side('client watches'); sh('cw'); x.close()
print('failed',bad)
