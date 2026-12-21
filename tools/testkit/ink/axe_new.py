import sys; sys.path.insert(0,'/home/claude/ink'); from look import *; from wdload import C
ax=open('/tmp/axe/node_modules/axe-core/axe.min.js').read(); t=[x for x in get('/work/mine','client')['topics'] if x['files']][0]['id']
J=[('client','/client'),('client','/client/work-done'),('client','/client/work-done?view=time'),('client','/client/work-done?view=files'),('client','/client/work-done?item='+t),('admin',f'/admin/work-done/{C}'),('admin',f'/admin/work-done/{C}?item='+t),('admin','/admin/character'),('admin','/admin/music'),('admin','/admin'),('admin','/admin/settings')]
n=0
with sync_playwright() as pw:
    b=pw.chromium.launch()
    for st in('classic','feed'):
      for th in('dark','light'):
        for role,p in J:
            if st=='feed' and role=='client': continue
            for ph in(False,True):
                c=b.new_context(viewport=dict(width=390,height=820) if ph else dict(width=1280,height=1000),is_mobile=ph,has_touch=ph,reduced_motion='reduce'); c.add_init_script(f"if(location.protocol=='http:'){{localStorage.setItem('fm_style','{st}');localStorage.setItem('fm_tour','1');localStorage.setItem('fm_token','{tk[role]}');localStorage.setItem('fm_look','{th}')}}"); c.route('**://drive.google.com/**',fake); g=c.new_page(); g.on('pageerror',lambda e:print('ERR',p,e)); g.goto('http://localhost:5173'+p); g.wait_for_timeout(1500); g.evaluate(ax)
                r=g.evaluate("axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21aa']}).then(r=>r.violations.flatMap(v=>v.nodes.map(n=>[v.id,n.target.join(' ').slice(-80),n.any[0]?.data?.contrastRatio||'',n.html.slice(0,90)])))")
                if g.evaluate('document.documentElement.scrollWidth>innerWidth+1'): print('WIDE',p,ph)
                for x in r: n+=1; print(st,th,'phone' if ph else 'pc',p[:30],x)
                c.close()
print('issues',n)
