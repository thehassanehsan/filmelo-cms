# The open board: take a video, five stages, static posts, names for posts, new project and brand
import sys,json,subprocess,threading; sys.path.insert(0,'/home/claude/ink'); from look import *
import urllib.error
bad=0
def ok(n,c,x=''):
    global bad; bad+=not c; print('PASS' if c else 'FAIL',n,'' if c else str(x)[:260])
def sql(q): return subprocess.run(['psql','-h','localhost','-U','fm','fm','-Atqc',q],env={'PGPASSWORD':'fm'},capture_output=True,text=True).stdout.strip()
def req(m,p,d=None,r='admin'):
    try: return 200,json.load(u.build_opener(u.ProxyHandler({})).open(u.Request('http://localhost:5000/api'+p,json.dumps(d).encode() if d is not None else None,{'Authorization':'Bearer '+tk[r],'Content-Type':'application/json'},method=m)))
    except urllib.error.HTTPError as e: return e.code,json.load(e)
P='professional'; U='http://localhost:5173'; me=[x for x in get('/users',P) if x['name']=='Ayesha Khan'] or [x for x in get('/users') if x['role']==P]; 
B=[b for b in get('/brands') if b['name']=='Corner Cafe'][0]
s,p=req('POST','/projects',dict(title='Project January',client_id=B['client_id'],videos=['Latte art reel','Barista story',''],statics=['Opening hours'])); ok('project with its list',s==200,p)
s,x=req('POST','/projects',dict(title='project january ',client_id=B['client_id'])); ok('no second project with that name',s==409,x)
ok('team cannot make projects',req('POST','/projects',dict(title='x',client_id=B['client_id']),P)[0]==403)
def board(r=P): return {l['name']:l for l in get('/board',r)['lists']}
b=board(); card=[c for c in b['Corner Cafe']['cards'] if c['title']=='Project January'][0]; it={i['title']:i for i in card['items']}
ok('the team sees it on the board',len(it)==3 and card['videos']==2 and card['statics']==1,card); ok('and every brand but hidden ones','Solo Services' not in b and len(b)>4,list(b)); ok('hidden one is there for the super admin only','Solo Services' in board('super') if 'super' in tk else True)
ok('client has no board',req('GET','/board',None,'client')[0]==403); a=it['Latte art reel']['id']
ok('client cannot take',req('POST',f'/tasks/{a}/take',None,'client')[0]==403); ok('not mine yet',req('GET',f'/tasks/{a}',None,P)[0]==404)
s,t=req('POST',f'/tasks/{a}/take',None,P); ok('taken',s==200 and t['assigned_to'],t); ok('twice is fine',req('POST',f'/tasks/{a}/take',None,P)[0]==200); ok('no one else can',req('POST',f'/tasks/{a}/take')[0]==409)
# two people at the very same moment
v=it['Barista story']['id']; out=[]; th=[threading.Thread(target=lambda r=r:out.append(req('POST',f'/tasks/{v}/take',None,r)[0])) for r in (P,'admin')]; [x.start() for x in th]; [x.join() for x in th]; ok('only one of two wins',sorted(out)==[200,409],out)
req('PUT','/tasks/'+v,dict(assigned_to=None))
hid=sql("select t.id from tasks t join projects p on p.id=t.project_id join clients c on c.id=p.client_id where c.is_hidden and t.status<>'done' limit 1"); ok('hidden work cannot be taken',req('POST',f'/tasks/{hid}/take',None,P)[0]==404)
ok('someone else cannot put it back',req('POST',f'/tasks/{a}/drop')[0]==403); ok('put back',req('POST',f'/tasks/{a}/drop',None,P)[0]==200 and [i for i in [c for c in board()['Corner Cafe']['cards'] if c['title']=='Project January'][0]['items'] if i['id']==a][0]['assigned_to'] is None)
# posted
s,t=req('PUT','/tasks/'+v,dict(status='posted')); ok('posted is finished too',t['status']=='done' and t['posted'] is True); m=[x for x in get('/brands/progress') if x['brand_id']==B['id']][0]
s,t=req('PUT','/tasks/'+v,dict(status='done')); ok('back to completed',t['status']=='done' and t['posted'] is False); s,t=req('PUT','/tasks/'+v,dict(status='todo')); ok('and to do',t['status']=='todo' and not t['posted']); ok('no made-up kind',req('PUT','/tasks/'+v,dict(kind='x'))[0]==400)
# Trello's own card joins the project made here
E=subprocess.run(['node','-e','''const {pool}=require('/home/claude/filmelo-cms/backend/db/schema');const {syncBrand}=require('/home/claude/filmelo-cms/backend/lib/orionsync');(async()=>{const b=(await pool.query('select * from brands where id=$1',['%s'])).rows[0];const d=(s)=>({cards:[{url:'https://trello.com/c/jan1',name:'Project January',planned:4,items:[{name:'latte art reel',status:'EDIT'},{name:'Chef table',status:s,posted:s==='POSTED'}]}]});await syncBrand(pool,b,'Corner Cafe',d('EDIT'));await syncBrand(pool,b,'Corner Cafe',d('POSTED'));process.exit()})().catch(e=>{console.log(e);process.exit(1)})'''%B['id']],env={'DATABASE_URL':'postgresql://fm:fm@localhost:5432/fm','JWT_SECRET':'t','NODE_TLS_REJECT_UNAUTHORIZED':'0','PATH':'/usr/bin:/bin:/usr/local/bin:/opt/node22/bin'},capture_output=True,text=True)
n=sql(f"select count(*) from projects where client_id='{B['client_id']}' and title='Project January'"); T=[t for t in get('/tasks') if t['project_id']==p['id']]; ok('one project, not two',n=='1',E.stdout+E.stderr); ok('one video of each name',sorted(t['title'] for t in T)==['Barista story','Chef table','Latte art reel','Opening hours'],E.stdout+E.stderr+str(E.returncode)); ok('posted by Trello',[t for t in T if t['title']=='Chef table'][0]['posted'] is True); ok('static is not a video',[t for t in T if t['title']=='Opening hours'][0]['kind']=='static')
# names
po=get('/posts')['posts'][0]; ok('name it',req('PUT','/posts/'+po['id'],dict(alias='Chef cut'))[0]==200 and [x for x in get('/posts')['posts'] if x['id']==po['id']][0]['alias']=='Chef cut'); ok('team cannot name',req('PUT','/posts/'+po['id'],dict(alias='x'),P)[0]==403); req('PUT','/posts/'+po['id'],dict(alias=''))
with sync_playwright() as pw:
    br=pw.chromium.launch(); k=0
    for look in ('classic','feed'):
        for ph in (0,1):
            for th in ('dark','light'):
                k+=1; n=f'{look} {"phone" if ph else "desktop"} {th}: '
                def page(role):
                    x=br.new_context(viewport=dict(width=360,height=740) if ph else dict(width=1440,height=900),is_mobile=bool(ph),has_touch=bool(ph)); x.add_init_script(f"localStorage.setItem('fm_style','{look}');localStorage.setItem('fm_tour','1');localStorage.setItem('fm_look','{th}');localStorage.setItem('fm_token','{tk[role]}')"); g=x.new_page(); g.set_default_timeout(8000); g.on('pageerror',lambda e:ok(n+'page error',False,e)); return x,g
                side=lambda w:ok(n+w+' no sideways',g.evaluate('document.documentElement.scrollWidth<=innerWidth'))
                x,g=page(P); g.goto(U+'/professional'); g.wait_for_selector('[data-tour=nav-board]:visible'); g.click('[data-tour=nav-board]:visible'); g.wait_for_selector('.kb .kl'); side('board'); g.get_by_role('button',name='Free to take').click(); g.wait_for_timeout(300); T=g.locator('.kc-items li').count(); ok(n+'only free ones',T>0 and g.locator('.kc-items li.free').count()==T,T)
                q=g.get_by_label('Take Barista story'); q.scroll_into_view_if_needed(); q.click(); g.wait_for_timeout(900); g.get_by_role('button',name='Everything').click(); g.wait_for_timeout(300); ok(n+'mine now',g.locator('.kc-items li',has_text='Barista story').locator('text=You').count()==1)
                g.click('[data-tour=nav-tasks]:visible'); g.wait_for_selector('.mine .of-brand'); ok(n+'by brand',g.locator('.mine .of-brand h2',has_text='Corner Cafe').count()==1 and g.locator('.mine .task-line',has_text='Barista story').count()==1); side('my tasks'); g.screenshot(path=f'/home/claude/shots/mine{k}.png')
                g.click('[data-tour=view-list]'); g.wait_for_selector('.mine:not(:has(.of-brand))'); ok(n+'list',g.locator('.mine .task-line',has_text='Barista story').count()==1); g.click('[data-tour=view-by-stage]'); g.wait_for_selector('.lists,.stages'); ok(n+'five stages',g.locator('.lists .list').count()==5 or g.locator('.stages button').count()==5); side('stage')
                g.goto(U+'/professional/tasks'); g.locator('.mine .task-line-main',has_text='Barista story').click(); g.wait_for_selector('.stagebar'); ok(n+'five on the sheet',g.locator('.stagebar button').count()==5); side('sheet'); g.locator('.task-more').click(); g.get_by_role('button',name='Put it back on the board').click(); g.wait_for_timeout(900); ok(n+'gone from my tasks',g.locator('.mine .task-line',has_text='Barista story').count()==0); x.close()
                x,g=page('admin'); g.goto(U+'/admin/tasks'); g.wait_for_selector('.who-col,.ig-row'); T=g.inner_text('body'); ok(n+'nothing without a person','Needs a person' not in T and 'No one yet' not in T and 'Barista story' not in T)
                g.goto(U+'/admin/planner'); g.wait_for_selector('.wk'); ok(n+'nor in the week','Barista story' not in g.inner_text('body'))
                g.locator('[data-tour=new]:visible').first.click(); g.wait_for_selector('.new-what'); g.locator('.new-what button',has_text='Project').click(); g.locator('.pick-brand',has_text='Corner Cafe').click(); g.get_by_label('Name of the project').fill(f'Project Test {k}'); g.get_by_label('Videos, one on each line').fill('1. One\n2. Two'); g.get_by_label('Static posts, one on each line').fill('Menu card'); side('new project'); g.click('.task-save'); g.wait_for_timeout(1000)
                g.goto(U+f"/admin/brands/{B['id']}"); g.wait_for_selector('.which,.ig-chips'); ok(n+'project on the brand',g.locator('.which button,.ig-chips button',has_text=f'Project Test {k}').count()==1); g.locator('.which button,.ig-chips button',has_text=f'Project Test {k}').click(); g.wait_for_timeout(600); ok(n+'with its videos',g.locator('.vid,.ig-grid button[aria-label]').count()==2,g.locator('.vid,.ig-grid button[aria-label]').count())
                (g.locator('.kinds button',has_text='Static posts') if look=='classic' else g.locator('.ig-tabs button',has_text='Static posts')).click(); g.wait_for_timeout(500); g.locator('.which button,.ig-chips button',has_text=f'Project Test {k}').click(); g.wait_for_timeout(700); ok(n+'static posts tab',g.locator('text=Menu card').count()>=1); side('brand'); ok(n+'new project from here',g.get_by_role('button',name='New project').count()>=1)
                g.goto(U+'/admin/posted'); g.wait_for_selector('.gone-brand .name-it'); g.locator('.name-it').first.click(); g.get_by_label('Your name for this post').fill(f'My name {k}'); side('naming'); g.get_by_role('button',name='Save name').click(); g.wait_for_timeout(900); ok(n+'post shows my name',g.locator('.gone-brand li span.named',has_text=f'My name {k}').count()==1)
                if k==1:
                    g.goto(U+'/admin/posting'); g.wait_for_selector('.post-days'); 
                    g.locator('.create-btn').click(); g.locator('.new-what button',has_text='Brand').click(); g.get_by_label('What’s the brand called?').fill('Brand New Bakery'); g.click('.task-save'); g.wait_for_url('**/admin/brands/*'); g.wait_for_selector('text=Brand New Bakery'); ok('new brand opens',True)
                x.close()
print('failed',bad)
