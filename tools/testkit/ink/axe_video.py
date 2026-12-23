import sys; sys.path.insert(0,'/home/claude/ink'); from look import *;  
ax=open('/tmp/axe/node_modules/axe-core/axe.min.js').read()
T=[t for t in get('/tasks') if t['title']=='Nihari'][0]; R=[t for t in get('/tasks') if t['title']=='Biryani reel'][0]; card=[c for l in get('/board')['lists'] for c in l['cards'] if c['project_id']==T['project_id']][0]['id']
J=[('admin',f"/admin/tasks?task={T['id']}",'[data-row=Client] > button'),('admin',f"/admin/tasks?task={T['id']}",'[data-row=Posted] > button'),('admin',f"/admin/tasks?task={R['id']}",None),('admin',f'/admin/trello?card={card}','.play-dot'),('admin','/admin/posting?day='+T['posted_on'],'.post-top'),('admin','/admin/posted','.gone-brand li .named'),('admin','/admin/posted','.gone-brand li:nth-child(2) > button:first-child'),('admin','/admin/deliverables',None),('client','/client/projects',None),('client','/client/projects','.cv-tile button:not(:disabled)')]
n=0
with sync_playwright() as pw:
    b=pw.chromium.launch()
    for st in('classic','feed'):
      for th in('dark','light'):
        for role,p,do in J:
            if st=='feed' and role=='client': continue
            for ph in(False,True):
                c=b.new_context(viewport=dict(width=390,height=820) if ph else dict(width=1280,height=1000),is_mobile=ph,has_touch=ph,reduced_motion='reduce'); c.add_init_script(f"if(location.protocol=='http:'){{localStorage.setItem('fm_style','{st}');localStorage.setItem('fm_tour','1');localStorage.setItem('fm_token','{tk[role]}');localStorage.setItem('fm_look','{th}')}}"); c.route('**://drive.google.com/**',fake); g=c.new_page(); g.on('pageerror',lambda e:print('ERR',p,e)); g.goto('http://localhost:5173'+p); g.wait_for_timeout(1500); (g.locator(do).first.click(),g.wait_for_timeout(700)) if do and g.locator(do).count() else (do and print('MISSING',p,do)); g.evaluate(ax)
                r=g.evaluate("axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21aa']}).then(r=>r.violations.flatMap(v=>v.nodes.map(n=>[v.id,n.target.join(' ').slice(-80),n.any[0]?.data?.contrastRatio||'',n.html.slice(0,90)])))")
                if g.evaluate('document.documentElement.scrollWidth>innerWidth+1'): print('WIDE',p,ph)
                for x in r: n+=1; print(st,th,'phone' if ph else 'pc',p[:30],x)
                c.close()
print('issues',n)
