import sys; sys.path.insert(0,'/home/claude/ink'); from look import *; from wdload import call
bad=0
def T(n,c,x=''):
    global bad; print('PASS' if c else 'FAIL',n,'' if c else str(x)[:300]); bad+=not c
U='http://localhost:5173'
with sync_playwright() as pw:
    b=pw.chromium.launch()
    def page(role,ph=False):
        c=b.new_context(viewport=dict(width=390,height=800) if ph else dict(width=1280,height=850),is_mobile=ph,has_touch=ph); c.add_init_script(f"if(!sessionStorage.x){{sessionStorage.x=1;localStorage.setItem('fm_token','{tk[role]}');localStorage.setItem('fm_tour','1');localStorage.setItem('fm_style','classic')}}"); g=c.new_page(); g.on('pageerror',lambda e:T('page error',0,e)); return g
    g=page('client'); g.goto(U+'/client'); g.wait_for_timeout(1500); g.goto(U+'/client/work-done'); g.wait_for_timeout(1500); g.get_by_role('button',name='Timeline').click(); g.wait_for_timeout(600)
    g.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); g.evaluate("Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'))"); g.wait_for_timeout(1200)
    cid=get('/auth/me','client')['id'] if isinstance(get('/auth/me','client'),dict) and 'id' in get('/auth/me','client') else get('/auth/me','client')['user']['id']
    r=get(f'/trail?user={cid}'); k=[e['kind'] for e in r['events']]; labels=[e['label'] for e in r['events']]
    T('visit recorded','visit' in k,k); T('pages recorded',k.count('page')>=2 and any('Work done' in (l or '') for l in labels),labels); T('tap recorded',any(e['kind']=='tap' and e['label']=='Timeline' for e in r['events']),labels); T('leave with time','leave' in k,k)
    T('client cannot read',call('GET',f'/trail?user={cid}','client')[0]==403 if isinstance(call('GET',f'/trail?user={cid}','client'),tuple) else 0)
    pro=[x for x in tk if x not in('admin','client')][0]; T('team cannot read',call('GET','/trail/people',pro)[0]==403)
    T('no typing kept',all('password' not in json.dumps(e).lower() for e in r['events']))
    q=u.Request('http://localhost:5000/api/trail',json.dumps({'events':[{'kind':'evil','path':'x'},{'kind':'page','path':'x'*999,'label':'y'*999,'at':1}]}).encode(),{'Authorization':'Bearer '+tk['client'],'Content-Type':'application/json'},method='POST'); T('odd events',u.build_opener(u.ProxyHandler({})).open(q).status==204); e=get(f'/trail?user={cid}')['events']; T('trimmed, odd kind dropped',all(e2['kind']!='evil' for e2 in e) and max(len(e2['path'] or '') for e2 in e)<=200)
    T('summary',r['summary']['visits_week']>=1,r['summary'])
    a=page('admin'); a.goto(U+'/admin/activity'); a.wait_for_timeout(1800); T('people listed',a.locator('.trail-person').count()>=3); a.locator('.trail-person',has_text=r['person']['name']).first.click(); a.wait_for_timeout(1500); T('person page','/admin/people/' in a.url and a.locator('.trail-day li').count()>=4,a.url)
    a.get_by_role('button',name='Buttons').click(); a.wait_for_timeout(300); T('filter',a.locator('.trail-tap').count()>=1 and a.locator('.trail-page .trail-day .trail-visit').count()==0); a.screenshot(path='/tmp/t1.png',full_page=True)
    a.goto(U+'/admin/team'); a.wait_for_timeout(1500); a.get_by_role('link',name=r['person']['name']).first.click(); a.wait_for_timeout(1200); T('from logins','/admin/people/' in a.url)
    a.goto(U+'/admin/activity?tab=changes'); a.wait_for_timeout(1200); T('changes tab',a.locator('.log-row').count()>0)
    m=page('admin',True); m.goto(U+'/admin/crew'); m.wait_for_timeout(1500); m.locator('.world a[href*="/crew/"]').first.click(); m.wait_for_timeout(1200); f=m.get_by_role('button',name='Activity'); T('fold on person',f.count()>0); 
    if f.count(): f.first.click(); m.wait_for_timeout(1200); T('fold shows',m.locator('.trail-sum').count()==1)
    m.goto(U+'/admin/activity'); m.wait_for_timeout(1500); T('no sideways',m.evaluate('document.documentElement.scrollWidth<=innerWidth')); m.screenshot(path='/tmp/t2.png',full_page=True)
print('FAILED',bad)
