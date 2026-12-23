import sys,json; sys.path.insert(0,'/home/claude/ink'); from look import *
bad=0
def ok(n,c,x=''):
    global bad; bad+=not c; print('PASS' if c else 'FAIL',n,'' if c else str(x)[:220])
def put(p,d): return json.load(u.build_opener(u.ProxyHandler({})).open(u.Request('http://localhost:5000/api'+p,json.dumps(d).encode(),{'Authorization':'Bearer '+tk['admin'],'Content-Type':'application/json'},method='PUT')))
U='http://localhost:5173'; T=lambda i:[t for t in get('/tasks') if t['id']==i][0]; pid={x['name'].split()[0]:x['id'] for x in get('/users')}
with sync_playwright() as pw:
    b=pw.chromium.launch()
    def page(role,ph,style='feed'):
        c=b.new_context(viewport=dict(width=360,height=740) if ph else dict(width=1440,height=900),is_mobile=bool(ph),has_touch=bool(ph)); c.add_init_script(f"localStorage.setItem('fm_tour','1');localStorage.setItem('fm_token','{tk[role]}')"+(f";if(!localStorage.fm_style)localStorage.setItem('fm_style','{style}')" if style else '')); g=c.new_page(); g.set_default_timeout(7000); g.on('pageerror',lambda e:ok('page error',0,e)); return g
    for ph in (0,1):
        print('phone' if ph else 'desktop'); g=page('admin',ph)
        ts=[t for t in get('/tasks') if t['status']!='done' and t['client_name']=='Example Grill'][:4]; ids=[t['id'] for t in ts]
        for n,i in enumerate(ids): put('/tasks/'+i,dict(title=f'Clip {ph}{n}',status='todo' if n==3 else 'review',assigned_to=None if n==3 else pid['Sara'],due_date=f'2026-11-0{n+1}'))
        g.goto(U+'/admin'); card=lambda n:g.locator(f'.ig-post[aria-label="Clip {ph}{n}"]'); card(0).wait_for()
        ok('card names its brand','Example Grill' in card(0).inner_text()); ok('every card has a brand face',g.locator('.ig-post .ig-blank').count()==0,g.locator('.ig-post .ig-blank').count())
        card(0).get_by_role('button',name='Approve',exact=True).click(); g.wait_for_timeout(900); ok('approve button',T(ids[0])['status']=='done'); ok('card leaves',card(0).count()==0)
        g.locator('.toast button',has_text='Undo').first.click(); g.wait_for_timeout(900); ok('undo brings it back',T(ids[0])['status']=='review' and card(0).count()==1)
        m=card(1).locator('.ig-media'); m.scroll_into_view_if_needed(); m.click(); g.wait_for_timeout(600); ok('one tap changes nothing',T(ids[1])['status']=='review'); m.dblclick(); g.wait_for_timeout(1000); ok('double tap approves',T(ids[1])['status']=='done')
        card(2).get_by_role('button',name='Send back').click(); g.wait_for_timeout(800); ok('send back',T(ids[2])['status']=='in_progress')
        for _ in range(3):
            if card(3).count(): break
            g.locator('.ig-btn.wide',has_text='more').click(); g.wait_for_timeout(300)
        card(3).get_by_label(f'Give Clip {ph}3 to someone').click(); g.locator('.give-people button',has_text='Bilal').click(); g.wait_for_timeout(900); ok('give from the feed',T(ids[3])['assigned_to']==pid['Bilal'])
        g.evaluate('scrollTo(0,0)'); card(0).get_by_label(f'Comment on Clip {ph}0').click(); g.wait_for_selector('.modal'); ok('comment opens the task','Write a comment' in g.locator('.modal textarea, .modal input').evaluate_all("x=>x.map(e=>e.placeholder).join()")); g.keyboard.press('Escape'); g.wait_for_timeout(500)
        n0=g.locator('.stories .story-ring.seen').count(); g.locator('.stories button').nth(1).click(); g.wait_for_selector('.story'); first=g.locator('.story header b').inner_text(); r=g.locator('.story-tap').bounding_box(); bars=g.locator('.story-bars i').count()
        g.wait_for_timeout(7000); ok('story moves on by itself',g.locator('.story-bars .done').count()>=1)
        for _ in range(bars): g.mouse.click(r['x']+r['width']*.85,r['y']+40); g.wait_for_timeout(250)
        ok('then the next brand',g.locator('.story header b').inner_text()!=first); g.mouse.click(r['x']+20,r['y']+40); g.wait_for_timeout(200)
        g.mouse.move(r['x']+200,r['y']+60); g.mouse.down(); g.wait_for_timeout(300); w=g.locator('.story-bars .now em').evaluate('e=>getComputedStyle(e).transform'); g.wait_for_timeout(800); ok('hold pauses',w==g.locator('.story-bars .now em').evaluate('e=>getComputedStyle(e).transform')); g.mouse.up()
        g.keyboard.press('Escape'); g.wait_for_timeout(300); ok('escape closes, page scrolls again',g.locator('.story').count()==0 and g.evaluate("document.body.style.overflow")==''); ok('ring turns grey',g.locator('.stories .story-ring.seen').count()>n0)
        co=[c for c in get('/posting/coming') if not c['ready']]
        if co:
            nm=[x['name'] for x in get('/brands') if x['id']==co[0]['brand_id']][0]; g.get_by_label(nm+',').first.click()
            for _ in range(5):
                if g.locator('.story-do').count(): break
                g.keyboard.press('ArrowRight'); g.wait_for_timeout(200)
            g.locator('.story-do').click(); g.wait_for_timeout(800); ok('ready from a story',[c for c in get('/posting/coming') if c['brand_id']==co[0]['brand_id']][0]['ready']); g.locator('.story-do').click(); g.wait_for_timeout(600); ok('and not ready again',not [c for c in get('/posting/coming') if c['brand_id']==co[0]['brand_id']][0]['ready']); g.keyboard.press('Escape')
        g.goto(U+'/admin/tasks'); g.wait_for_selector('.ig-tasks'); g.locator('.ig-tasks .stories button',has_text='Sara').click(); g.locator('.ig-btn.main.wide').click(); ok('task for Sara',g.locator('.task-new .pick-who[aria-pressed=true]').inner_text().strip().endswith('Sara')); g.keyboard.press('Escape'); g.wait_for_timeout(400)
        g.goto(U+'/admin/posted'); g.wait_for_selector('.gone-brand li'); g.locator('.gone-brand li button:not([disabled])').first.click(); ok('post opens',g.locator('.modal').count()==1); g.keyboard.press('Escape'); g.wait_for_timeout(400)
        g.locator('.ig-dock a[aria-label=Brands]' if ph else '.ig-side a:has-text("Brands")').click(); g.wait_for_selector('.ig-brands a'); n=g.locator('.ig-brands a').count(); g.get_by_label('Search brands').fill('grill'); ok('search brands',0<g.locator('.ig-brands a').count()<n); g.locator('.ig-brands a',has_text='Example Grill').click(); g.wait_for_selector('.ig-grid')
        ok('grid shows the videos',g.locator('.ig-grid>button:not(.ig-add)').count()>0); g.locator('.ig-grid>button').first.click(); ok('tile opens its task',g.locator('.modal').count()==1); g.keyboard.press('Escape'); g.wait_for_timeout(400)
        g.get_by_role('button',name='New video').click(); ok('new video',g.locator('.task-new').count()==1); g.locator('.task-title-input').fill(f'From profile {ph}'); g.locator('.task-save').click(); g.wait_for_timeout(1000); ok('lands in the grid',g.locator('.ig-grid button',has_text=f'From profile {ph}').count()==1)
        g.locator('.ig-tabs button',has_text='Posts').click(); g.wait_for_selector('.ig-month'); h=g.locator('.ig-month h3').inner_text(); g.get_by_label('Earlier month').click(); g.wait_for_timeout(900); ok('earlier month',g.locator('.ig-month h3').inner_text()!=h); ok('posting checklist',g.locator('.ig-posting .post-card, .ig-posting ul').count()>0)
        for l in ('Numbers','Details'): g.locator('.highlights button',has_text=l).click(); ok(f'{l} opens',g.locator('.modal .panel').count()==1); g.keyboard.press('Escape'); g.wait_for_timeout(400)
        k=g.url.split('/')[-1].split('?')[0]
        for p in ('','/work',f'/brands/{k}',f'/brands/{k}?tab=posted','/tasks','/posted','/trello','/posting','/planner','/teamchat','/crew','/overview','/clients','/team-map','/settings','/projects','/map','/files'):
            g.goto(U+'/admin'+p); g.wait_for_timeout(1300); ok(f'no sideways {p or "/"}',g.evaluate('document.documentElement.scrollWidth<=innerWidth'),g.evaluate('document.documentElement.scrollWidth'))
        g.goto(U+'/admin'); g.wait_for_selector('.ig-home'); g.locator('[data-tour=menu]:visible').click(); g.locator('.style-row button',has_text='Classic').click(); g.wait_for_selector('.needs'); ok('one tap back to classic',g.locator('.ig-home,.ig-side,.ig-dock').count()==0 and not g.evaluate("document.documentElement.hasAttribute('data-feed')")); g.reload(); g.wait_for_selector('.needs'); ok('and it stays',True)
        g.locator('[data-tour=menu]:visible').click(); g.locator('.style-row button',has_text='Feed').click(); g.wait_for_timeout(600); g.goto(U+'/admin'); g.wait_for_selector('.ig-home'); ok('and forward again',True)
    print('people'); g=page('professional',1,None); g.goto(U+'/professional'); g.wait_for_timeout(2500); ok('team still sees classic',g.locator('.ig-home').count()==0 and g.locator('.needs,.hub').count()>0)
    g=page('professional',1); g.goto(U+'/professional'); g.wait_for_selector('.ig-home'); ok('team feed has no admin buttons',g.locator('.story-ring.add').count()==0 and g.get_by_label('to someone').count()==0); g=page('admin',1,None); g.goto(U+'/admin'); g.wait_for_timeout(2500); ok('you get the feed by default',g.locator('.ig-home').count()==1)
print('FAILED',bad)
