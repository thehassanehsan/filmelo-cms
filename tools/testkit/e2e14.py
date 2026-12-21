import sys; sys.path.insert(0,'/home/claude/ink'); from look import *; from wdload import call
import subprocess
bad=0
def T(n,c,x=''):
    global bad; print('PASS' if c else 'FAIL',n,'' if c else str(x)[:300]); bad+=not c
sql=lambda q: subprocess.run(['psql','-h','localhost','-U','fm','fm','-tAc',q],env={'PGPASSWORD':'fm'},capture_output=True,text=True).stdout.strip()
U='http://localhost:5173'; me=lambda r:get('/auth/me',r)
cid=me('client')['id']; pro=[k for k in tk if k not in('admin','client')][0]; pid=me(pro)['id']
T('starts off',me('client')['film_next'] is False)
r=call('PUT',f'/users/{cid}/next',{'film':True,'tour':True}); T('admin switches on',r=={'film_next':True,'tour_next':True},r)
T('client cannot switch',call('PUT',f'/users/{pid}/next',{'film':True},'client')[0]==403); T('team cannot',call('PUT','/films/next',{'role':'client','film':True},pro)[0]==403)
T('client film is promo',get('/films/mine','client')['film']=={'built':'clients'}); T('team film',get('/films/mine',pro)['film']=={'built':'team'})
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    def page(role,ph=False):
        c=b.new_context(viewport=dict(width=390,height=800) if ph else dict(width=1280,height=760),is_mobile=ph,has_touch=ph); c.add_init_script(f"if(!sessionStorage.x){{sessionStorage.x=1;localStorage.setItem('fm_token','{tk[role]}');localStorage.setItem('fm_tour','1');localStorage.setItem('fm_style','classic')}}"); g=c.new_page(); g.on('pageerror',lambda e:T('page error',0,e)); return g
    g=page('client'); g.goto(U+'/client'); g.wait_for_timeout(2500); T('film plays',g.locator('.film video').count()==1 and g.evaluate("!document.querySelector('.film video').paused"),g.locator('.film').count()); T('right film','clients.mp4' in (g.locator('.film video').get_attribute('src') or '')); g.screenshot(path='/tmp/f1.png')
    g.get_by_role('button',name='Skip').click(); g.wait_for_timeout(2500); T('film gone',g.locator('.film').count()==0); T('tutorial started by itself',g.locator('.tour-card, .walk, [class*="tour"]').count()>0); g.screenshot(path='/tmp/f2.png')
    T('both switched off',me('client')['film_next'] is False and me('client')['tour_next'] is False,me('client'))
    g.reload(); g.wait_for_timeout(2500); T('not again',g.locator('.film').count()==0)
    a=page('admin'); a.goto(U+f'/admin/people/{cid}'); a.wait_for_timeout(1500); s=a.get_by_role('switch',name='Play the opening film'); T('switch shown off',s.get_attribute('aria-checked')=='false'); s.click(); a.wait_for_timeout(600); T('switched on',me('client')['film_next'] is True)
    a.goto(U+'/admin/films'); a.wait_for_timeout(1500); T('films page',a.locator('.film-role').count()==3); a.locator('.film-role').nth(1).get_by_role('button',name='Start the tutorial again for all').click(); a.wait_for_timeout(800); T('tutorial on for team',me(pro)['tour_next'] is True); a.locator('.film-role select').first.select_option('none'); a.wait_for_timeout(600); T('client gets no film',get('/films/mine','client')['film'] is None); a.locator('.film-role select').first.select_option('clients'); a.wait_for_timeout(500); a.screenshot(path='/tmp/f3.png',full_page=True)
    m=page(pro,True); m.goto(U+'/professional'); m.wait_for_timeout(2500); T('team: no film, tutorial only',m.locator('.film').count()==0 and m.locator('[class*="tour"]').count()>0); T('no sideways',m.evaluate('document.documentElement.scrollWidth<=innerWidth'))
    call('PUT',f'/users/{pid}/next',{'film':True}); m.goto(U+'/professional'); m.wait_for_timeout(2500); T('phone film',m.locator('.film video').count()==1); m.screenshot(path='/tmp/f4.png'); m.evaluate("document.querySelector('.film video').dispatchEvent(new Event('ended'))"); m.wait_for_timeout(800); T('ends by itself',m.locator('.film').count()==0)
print('FAILED',bad)
