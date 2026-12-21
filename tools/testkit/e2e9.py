import sys,json,os; sys.path.insert(0,'/home/claude/ink'); from look import *
bad=0
def ok(n,c,x=''):
    global bad; bad+=not c; print('PASS' if c else 'FAIL',n,'' if c else str(x)[:220])
U='http://localhost:5173'
# the words come from the app itself, so a skipped step shows up here
with sync_playwright() as pw:
    b=pw.chromium.launch()
    def page(role,ph,style,tour=True):
        c=b.new_context(viewport=dict(width=360,height=740) if ph else dict(width=1440,height=900),is_mobile=bool(ph),has_touch=bool(ph)); c.add_init_script(f"localStorage.setItem('fm_token','{tk[role]}');if(!localStorage.fm_style)localStorage.setItem('fm_style','{style}')"+(";if(!localStorage.fm_tour)localStorage.setItem('fm_tour','1')" if tour else '')); g=c.new_page(); g.set_default_timeout(8000); g.on('pageerror',lambda e:ok('page error',0,e)); return g
    if 'chat' not in sys.argv:
      g=page('admin',1,'feed',False); g.goto(U+'/admin'); g.wait_for_selector('.tour-start'); ok('first visit offers it',True); g.keyboard.press('Escape'); g.reload(); g.wait_for_timeout(5000); ok('only once',g.locator('.tour').count()==0)
      g.locator('[data-tour=tour]').click(); g.locator('.tour-level').first.click(); g.wait_for_selector('.tour-say'); g.wait_for_timeout(700); g.keyboard.press('ArrowRight'); g.wait_for_selector('.tour-back'); g.keyboard.press('Escape'); ok('escape stops',g.locator('.tour').count()==0); g.locator('[data-tour=look]:visible').click(); g.wait_for_selector('.needs'); ok('look button on top',True); g.locator('[data-tour=look]:visible').click(); g.wait_for_selector('.ig-home'); d=g.evaluate("document.documentElement.dataset.theme"); g.locator('.theme-btn').click(); ok('light and dark on top',g.evaluate("document.documentElement.dataset.theme")!=d)
      g=page('admin',0,'feed'); g.goto(U+'/admin/tasks'); g.locator('.look-switch button',has_text='Classic').click(); g.wait_for_selector('.who-board'); ok('desktop switch works on any page',True)
    print('messages'); us=get('/users'); ay=[x['id'] for x in us if x['name']=='Ayesha Khan'][0]; me=[x['id'] for x in us if x['name'].startswith('Hassan')][0]
    for ph in (0,1):
        g=page('admin',ph,'feed'); t=page('professional',ph,'feed'); g.goto(U+'/admin/messages'); g.locator('.dm-chat',has_text='Ayesha Khan').click(); g.wait_for_selector('.dm-thread'); m=f'Hello from {ph} {os.getpid()}'; g.locator('.dm-box textarea').fill(m); g.locator('.dm-box textarea').press('Enter'); s=g.locator('.dm-say',has_text=m); s.wait_for(); ok('sends',True)
        t.goto(U+'/professional'); t.wait_for_timeout(2500); ok('she sees a number',t.locator('.dm-count:visible,.side-count:visible').count()>0); t.goto(U+'/professional/messages?to='+me); x=t.locator('.dm-say',has_text=m); x.wait_for(); x.dblclick(); t.wait_for_timeout(900); ok('double tap hearts',t.locator('.dm-heart').count()>0); t.locator('.dm-box button').last.click(); t.wait_for_timeout(700); ok('quick heart',t.locator('.dm-say.big').count()>0); g.wait_for_timeout(5000); ok('heart and answer arrive',g.locator('.dm-row.hearted',has_text=m).count()==1 and g.locator('.dm-say.big').count()>0)
        g.locator('.dm-box textarea').fill('Second'); g.locator('.dm-send').click(); g.wait_for_timeout(800); q=g.locator('.dm-say',has_text='Second').last; q.click(); g.wait_for_selector('.dm-menu'); g.locator('.dm-menu button',has_text='Edit').click(); g.locator('.dm-box textarea').fill(f'Second, fixed {ph}'); g.locator('.dm-send').click(); g.wait_for_timeout(800); e=g.locator('.dm-say',has_text=f'Second, fixed {ph}'); ok('edit',e.count()==1); t.wait_for_timeout(4500); g.wait_for_timeout(4500); ok('seen',g.locator('.dm-seen').count()==1)
        e.click(); g.wait_for_selector('.dm-menu'); g.locator('.dm-menu button',has_text='Pass on').click(); g.locator('.dm-pass div',has_text='Bilal').locator('button').click(); g.wait_for_timeout(700); ok('pass on',any(z['content']==f'Second, fixed {ph}' for z in get('/messages/'+[x['id'] for x in us if x['name'].startswith('Bilal')][0]))); g.keyboard.press('Escape'); g.wait_for_timeout(300)
        e.click(); g.locator('.dm-menu .bad').click(); g.locator('.dm-menu .bad').click(); g.wait_for_timeout(700); ok('delete asks, then deletes',g.locator('.dm-gone').count()>0)
        if ph: g.locator('.dm-back').click()
        g.locator('.dm-chat',has_text='Team chat').click(); g.wait_for_selector('.dm-thread'); g.locator('.dm-box textarea').fill(f'All {m}'); g.locator('.dm-send').click(); g.wait_for_timeout(800); ok('team chat',any(z['content']==f'All {m}' for z in get('/teamchat'))); ok('no sideways',g.evaluate('document.documentElement.scrollWidth<=innerWidth')); g.context.close(); t.context.close()
print('FAILED',bad)
