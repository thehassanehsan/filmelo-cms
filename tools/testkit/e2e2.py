import subprocess as _sp
def seen_all(): _sp.run(['psql','-h','localhost','-U','fm','fm','-qc','update users set film_next=false,tour_next=false'],env={'PGPASSWORD':'fm'})
import json,urllib.request as u,datetime
from playwright.sync_api import sync_playwright
A='http://localhost:5000/api'; W='http://localhost:5173'; SH='/home/claude/shots/'
def call(m,p,b=None,t=None):
    r=u.Request(A+p,method=m,data=json.dumps(b).encode() if b else None,headers={'Content-Type':'application/json',**({'Authorization':'Bearer '+t} if t else {})}); return json.load(u.build_opener(u.ProxyHandler({})).open(r))
P=F=0
def ok(n,v,i=''):
    global P,F
    if v: P+=1
    else: F+=1; print('FAIL',n,i)
tok='local-test-setup'
with sync_playwright() as pw:
    b=pw.chromium.launch()
    def page(t=None,mobile=False):
        x=b.new_context(viewport={'width':390,'height':844} if mobile else {'width':1440,'height':900}); x.add_init_script("try{localStorage.setItem('fm_tour','1');localStorage.fm_style||localStorage.setItem('fm_style','classic')}catch(e){}"); seen_all(); g=x.new_page(); g.set_default_timeout(6000); g.route('**/*youtube*/**',lambda r:r.abort()); g.on('pageerror',lambda e:ok('page error '+g.url,False,e)); g.on('console',lambda m: ok('console '+g.url,False,m.text[:200]) if m.type=='error' and 'status of 4' not in m.text and 'ERR_' not in m.text else None)
        if t: g.goto(W+'/login'); g.evaluate("t=>localStorage.setItem('fm_token',t)",t)
        return g
    g=page(); g.goto(W+'/setup#'+tok); g.wait_for_selector('text=Welcome, Hassan'); g.screenshot(path=SH+'setup.png')
    g.locator('input[type=password]').nth(0).fill('my-own-pass-1'); g.locator('input[type=password]').nth(1).fill('my-own-pass-2'); g.click('text=Open my workspace'); ok('setup mismatch told',g.locator('text=don’t match').count())
    g.locator('input[type=password]').nth(1).fill('my-own-pass-1'); g.click('text=Open my workspace'); g.wait_for_url('**/admin'); ok('setup opens workspace',True)
    g.reload(); g.wait_for_timeout(800); ok('stays signed in',g.url.endswith('/admin'))
    T=g.evaluate("localStorage.getItem('fm_token')")
    # sign up -> approve
    r=page(); r.goto(W+'/register'); ins=r.locator('form input'); [ins.nth(i).fill(v) for i,v in enumerate(['New Person','new@x.co'])]; pwd=r.locator('form input[type=password]'); [pwd.nth(i).fill('password1') for i in range(pwd.count())]; r.click('form button[type=submit]'); r.wait_for_timeout(1200); ok('sign-up waits',r.locator('text=on the list').count(),r.inner_text('body')[:300]); r.screenshot(path=SH+'pending.png')
    r.goto(W+'/forgot-password'); r.locator('form input').first.fill('new@x.co'); r.click('form button[type=submit]'); r.wait_for_timeout(600); ok('forgot explains',r.locator('text=Ask your admin').count())
    g.goto(W+'/admin/team'); g.click('button:has-text("Approve")'); g.wait_for_timeout(600); g.screenshot(path=SH+'team.png'); NP=call('POST','/auth/login',dict(email='new@x.co',password='password1'))['token']; ok('approved can sign in',NP)
    adm=next(x for x in call('GET','/users',t=T) if x['email']=='admin@filmelo.com')
    row=g.locator('tr',has_text='admin@filmelo.com'); row.locator('button[title=Edit], button:has(svg.lucide-pencil), button:has(svg.lucide-square-pen), button:has(svg.lucide-pen)').first.click(); g.locator('input[type=password]').fill('partner-pass-9'); g.locator('.modal button[type=submit]').click(); g.wait_for_timeout(900); AT=call('POST','/auth/login',dict(email='admin@filmelo.com',password='partner-pass-9'))['token']; ok('partner password set in screen',AT)
    cu=call('POST','/users',dict(name='Client One',email='cl@x.co',password='password1',role='client'),T); CT=call('POST','/auth/login',dict(email='cl@x.co',password='password1'))['token']
    np=next(x for x in call('GET','/users',t=T) if x['email']=='new@x.co')['id']
    c1=call('POST','/clients',dict(company_name='Open Grill',industry='Restaurant',user_id=cu['id']),T); c2=call('POST','/clients',dict(company_name='Quiet Cafe',industry='Cafe'),T)
    p1=call('POST','/projects',dict(title='Open reels',client_id=c1['id'],member_ids=[np]),T); p2=call('POST','/projects',dict(title='Quiet reels',client_id=c2['id'],member_ids=[np]),T)
    for p,n in ((p1,'Open cut'),(p2,'Quiet cut')): call('POST','/tasks',dict(title=n,project_id=p['id'],assigned_to=np,monetary_value=50),T)
    call('POST','/invoices',dict(client_id=c1['id'],amount=100,due_date='2025-01-01'),T); call('POST','/sales',dict(company_name='Deal X'),T); call('POST','/sales',dict(company_name='Acme'),T); call('POST','/accounting',dict(type='income',description='x',amount=5,entry_date='2026-12-01'),T)
    for k,l in (('video','https://www.youtube.com/shorts/abcdefghijk'),('folder','https://www.dropbox.com/s/x')): call('POST','/deliverables',dict(title='Film '+k,client_id=c1['id'],project_id=p1['id'],video_link=l),T)
    call('POST','/reports',dict(title='Nov report',type='monthly',client_id=c1['id'],status='draft'),T); call('POST','/dailyreports',dict(report_date='2026-12-17',tasks_completed='Edited'),NP) 
    # hide from the screen
    g.goto(W+'/admin/clients'); g.click('button[aria-label="Make Quiet Cafe private"]'); g.wait_for_timeout(700); ok('client private',g.locator('.private-tag').count()==1); g.screenshot(path=SH+'clients_priv.png')
    g.goto(W+'/admin/projects'); g.wait_for_selector('text=Quiet reels'); ok('project tagged through client',g.locator('.private-tag').count()==1); g.screenshot(path=SH+'projects.png')
    g.goto(W+'/admin/sales'); g.click('button[aria-label="Make Deal X private"]'); g.wait_for_timeout(500); ok('deal private',g.locator('.private-tag').count()>=1)
    g.goto(W+'/admin/tasks'); g.wait_for_selector('text=Quiet cut'); ok('card tagged',g.locator('.who-board .private-tag').count()==1); g.screenshot(path=SH+'board.png')
    g.goto(W+'/admin/activity?tab=changes'); g.wait_for_selector('.log-row'); sel=g.locator('.log-select'); sel.nth(2).select_option('hidden'); sel.nth(3).select_option('nameless'); g.wait_for_timeout(600); g.screenshot(path=SH+'activity.png'); g.reload(); g.wait_for_selector('.log-row'); ok('log choices kept',g.locator('.log-row.is-hidden').count()>=1); ok('activity names things',g.locator('.log-text b').count()>3)
    g.goto(W+'/admin/private'); g.wait_for_selector('.private-row'); g.screenshot(path=SH+'private.png',full_page=True); ok('private page lists',g.locator('.private-row').count()==2,g.locator('.private-row').count())
    g.click('text=See what others see'); g.wait_for_timeout(1500); ok('viewing pill',g.locator('text=Viewing as others').count()); g.goto(W+'/admin/projects'); g.wait_for_selector('text=Open reels'); ok('view as hides',g.locator('text=Quiet reels').count()==0); g.screenshot(path=SH+'viewas.png'); g.click('text=Viewing as others'); g.wait_for_timeout(1500); ok('exit view as',g.locator('text=Quiet reels').count()>0)
    # other people
    a=page(AT); pages=['','overview','tasks','planner','clients','projects','deliverables','sales','reports','invoices','accounting','dailyreports','daily-reports','team','earnings','activity','export','maps/team','team-map','brand-map','messages','team-chat','chat','drive','settings','more','private']
    import re; src=open('/home/claude/filmelo-cms/frontend/src/App.jsx').read(); R=sorted(set(re.findall(r'path="(/(?:admin|professional|client)[^":*]*)"',src)))
    for role,t in (('admin',AT),('professional',NP),('client',CT)):
        for mob in (False,True):
            q=page(t,mob)
            for path in [x for x in R if x.startswith('/'+role)]:
                q.goto(W+path); q.wait_for_timeout(650); tx=q.inner_text('body'); ok(f'{role} {path} leak',not re.search('Quiet|Deal X|Private\\b(?! work)',tx),tx[:100]); ok(f'{role} {path} empty',len(tx)>40); ok(f'{role} {path} {mob} overflow',q.evaluate('document.documentElement.scrollWidth<=innerWidth+1'))
                if path.endswith('private'): ok('private page closed',not q.url.endswith('private'))
    for path in [x for x in R if x.startswith('/admin')]: g.goto(W+path); g.wait_for_timeout(500); ok('super '+path,len(g.inner_text('body'))>40)
    # fixes
    a.goto(W+'/admin/invoices'); a.wait_for_timeout(900); ok('overdue can be paid',a.locator('tr',has_text='Open Grill').count()); a.screenshot(path=SH+'invoices.png'); a.click('button[title="Edit"]'); a.locator('.modal input[type=number]').fill('150'); a.locator('.modal button[type=submit]').click(); a.wait_for_timeout(600); ok('invoice edited',float(call('GET','/invoices',t=AT)[0]['amount'])==150)
    a.click('button:has-text("Paid"), button[title*="aid"]'); a.wait_for_timeout(600); ok('invoice paid',call('GET','/invoices',t=AT)[0]['status']=='paid')
    a.goto(W+'/admin/projects'); a.click('button[aria-label="Edit Open reels"]'); a.wait_for_selector('.modal'); a.screenshot(path=SH+'projedit.png'); a.locator('.modal button[type=submit]').click(); a.wait_for_timeout(700); ok('project edit keeps people',[m['id'] for m in call('GET','/projects/'+p1['id'],t=AT)['members']][-1:]==[np] and len(call('GET','/projects/'+p1['id'],t=AT)['members'])==2)
    for path in ('clients','reports','deliverables','sales','team','accounting'):
        a.goto(W+'/admin/'+path); a.wait_for_timeout(600); e=a.locator('main button[title="Edit"], main button[aria-label^="Edit"], main button:has(svg.lucide-pen-line), main button:has(svg.lucide-edit2), main button:has(svg.lucide-pen)').first
        if e.count(): e.click(); a.wait_for_timeout(300); s=a.locator('.modal button[type=submit]'); s.click(); a.wait_for_timeout(700); ok(f'edit+save {path}',a.locator('.modal').count()==0,a.locator('.toast').all_inner_texts())
        else: print('no edit button on',path)
    pr=page(NP); pr.goto(W+'/professional/reports'); pr.wait_for_timeout(600); ok('no delete for pro',pr.locator('main .btn-danger').count()==0)
    cl=page(CT); cl.goto(W+'/client/invoices'); cl.wait_for_timeout(600); ok('client invoices',cl.locator('text=FM-').count()); cl.screenshot(path=SH+'clinv.png')
    # messages: scroll position stays
    cid=call('GET','/messages/allowed-contacts',t=AT)
    for i in range(30): call('POST','/teamchat',dict(content=f'line {i}'),AT)
    for path in [x for x in R if x.endswith('chat')][:1]:
        a.goto(W+path); a.wait_for_timeout(1500); js="()=>{const e=[...document.querySelectorAll('main *')].find(x=>x.scrollHeight>x.clientHeight+80&&/auto|scroll/.test(getComputedStyle(x).overflowY));if(!e)return null;return e}"; 
        st=a.evaluate("()=>{const e=("+js+")();if(!e)return -1;e.scrollTop=0;return 0}"); a.wait_for_timeout(9000); ok('chat stays where you scrolled',a.evaluate("()=>{const e=("+js+")();return e?e.scrollTop:-1}")<50,st)
    # offline start, signed out elsewhere
    a.route('**/api/**',lambda r:r.abort()); a.goto(W+'/admin'); a.wait_for_timeout(700); ok('offline keeps session',a.locator('text=Can’t reach').count() and a.evaluate("!!localStorage.fm_token")); a.unroute('**/api/**'); a.click('text=Try again'); a.wait_for_timeout(900); ok('back online',a.url.endswith('/admin'))
    call('PUT','/users/'+adm['id'],dict(new_password='another-pass-1'),T); a.goto(W+'/admin/clients'); a.wait_for_timeout(900); ok('signed out elsewhere',a.url.endswith('/login'),a.url)
    m=page(T,True); 
    for s in ('private','activity','clients','more'): m.goto(W+'/admin/'+s); m.wait_for_timeout(900); ok('m overflow '+s,m.evaluate('document.documentElement.scrollWidth<=innerWidth+1')); m.screenshot(path=SH+f'm_{s}.png')
    b.close()
print(P,'passed',F,'failed')
