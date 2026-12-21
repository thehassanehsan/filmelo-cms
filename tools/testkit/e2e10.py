import subprocess as _sp
def seen_all(): _sp.run(['psql','-h','localhost','-U','fm','fm','-qc','update users set film_next=false,tour_next=false'],env={'PGPASSWORD':'fm'})
import sys,json,os; sys.path.insert(0,'/home/claude/ink'); from look import *
import subprocess
bad=0
if os.environ.get('NEWTOK'): tk[os.environ['NEWROLE']]=os.environ['NEWTOK']
def ok(n,c,x=''):
    global bad; bad+=not c; print('PASS' if c else 'FAIL',n,'' if c else str(x)[:260],flush=True)
U='http://localhost:5173'; only=sys.argv[1:] 
def count(): return subprocess.run(['psql','-h','localhost','-U','fm','fm','-Atc',"select (select count(*) from tasks),(select count(*) from deliverables),(select count(*) from task_comments),(select count(*) from deliverable_remarks),(select md5(string_agg(id::text||status||coalesce(assigned_to::text,''),',' order by id)) from tasks)"],capture_output=True,text=True,env={**os.environ,'PGPASSWORD':'fm'}).stdout.strip()
c0=count()
with sync_playwright() as pw:
    b=pw.chromium.launch()
    for ph in (1,0):
        for role in ('admin','professional','client'):
            for style in ('feed','classic') if role!='client' else ('classic',):
                n=f"{'phone' if ph else 'desktop'} {role} {style}"
                if only and not any(o in n for o in only): continue
                c=b.new_context(viewport=dict(width=360,height=740) if ph else dict(width=1440,height=900),is_mobile=bool(ph),has_touch=bool(ph)); c.add_init_script(f"localStorage.setItem('fm_token','{tk[role]}');localStorage.setItem('fm_style','{style}');if(!localStorage.fm_tour)localStorage.setItem('fm_tour','1')"); seen_all(); g=c.new_page(); g.set_default_timeout(8000); g.on('pageerror',lambda e:ok(n+' page error',0,e)); writes=[]; g.on('request',lambda r:r.method in('POST','PUT','DELETE') and '/api/' in r.url and '/api/trail' not in r.url and writes.append(r.method+r.url))
                g.goto(U+'/'+role); g.wait_for_selector('[data-tour=tour]'); g.wait_for_timeout(1200); W=g.evaluate("async([r,f])=>{const m=await import('/src/lib/tour.js');return m.levelsFor({role:r}).map(l=>({id:l.id,p:!!l.practice,t:l.steps('/'+r,f).map(s=>[s.title,s.act||'',!!s.inner])}))}",[role,style=='feed'])
                g.locator('[data-tour=tour]:visible').first.click()
                for li,L in enumerate(W):
                    g.wait_for_selector('.tour-start'); g.locator('.tour-level').nth(li).click(); saw=[]; writes.clear()
                    for i,(t,act,inner) in enumerate(L['t']):
                        try: g.wait_for_function("([t,i])=>{const h=document.querySelector('.tour-say h2'),s=document.querySelector('.tour-say');return h&&h.textContent===t&&s.style.visibility!=='hidden'&&document.querySelector('.tour-count').textContent.startsWith(i+1+' ')}",arg=[t,i],timeout=9000)
                        except Exception:
                            h=g.locator('.tour-say h2'); ok(f"{n} {L['id']}: step “{t}”",0,'saw '+(h.inner_text() if h.count() else 'nothing')+' '+g.url); g.screenshot(path=f"/tmp/bad_{n.replace(' ','_')}_{L['id']}_{i}.png"); break
                        g.wait_for_timeout(560); saw.append(t)
                        r=g.evaluate("()=>{const q=s=>document.querySelector(s)?.getBoundingClientRect(),h=q('.tour-hole'),s=q('.tour-say');return {in:s.left>=0&&s.right<=innerWidth+1&&s.top>=0&&s.bottom<=innerHeight+1,over:Math.min(h.right,s.right)-Math.max(h.left,s.left)>2?Math.round(Math.min(h.bottom,s.bottom)-Math.max(h.top,s.top)):0,h:[h.left,h.top,h.width,h.height].map(Math.round),s:[s.left,s.top,s.width,s.height].map(Math.round)}}")
                        if not r['in'] or r['over']>8: ok(f"{n} {L['id']}: “{t}” placed well",0,r); g.screenshot(path=f"/tmp/bad_{n.replace(' ','_')}_{L['id']}_{i}.png")
                        if t=='Made a new version?': ok(n+' window closed first',g.locator('.modal-overlay').count()==0)
                        if act=='tap' and (i+li+ph)%2 and not inner:
                            g.wait_for_timeout(450); h=g.evaluate("()=>{const r=document.querySelector('.tour-hole').getBoundingClientRect();return [r.left,r.top,r.width,r.height]}"); g.mouse.click(h[0]+h[2]/2,h[1]+min(h[3]/2,h[3]-12)) # a real press on the lit thing
                        elif act=='type': g.locator('.tour-next.help').click(); g.wait_for_timeout(250); g.locator('.tour-next:not(.help)').click()
                        else: g.locator('.tour-next').click()
                    done=saw==[x[0] for x in L['t']]; ok(f"{n} {L['id']}: all {len(saw)} steps",done)
                    if L['p']: ok(f"{n} {L['id']}: nothing sent",not writes,writes)
                    if not done: g.keyboard.press('Escape'); g.wait_for_timeout(500); g.locator('[data-tour=tour]:visible').first.click()
                g.wait_for_selector('.tour-start'); g.wait_for_timeout(300)
                ok(f'{n}: real data is back',not g.evaluate("document.body.innerText.includes('Practice Kitchen')")); c.close()
ok('database untouched',count()==c0,(c0,count())); print('FAILED',bad)
