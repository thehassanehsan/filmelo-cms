import sys; sys.path.insert(0,'/home/claude/ink'); from look import *
k=[l['key'] for l in get('/board')['lists'] if l['name']=='Example Grill'][0]; cid=[c['id'] for l in get('/board')['lists'] for c in l['cards'] if c['nobody']>0][0]; P=['/admin','/admin/work',f'/admin/brands/{k}',f'/admin/brands/{k}?open=details',f'/admin/brands/{k}?open=posting',f'/admin/brands/{k}?open=posted','/admin/trello','/admin/trello?card='+cid,'/admin/tasks','/admin/crew','/admin/overview','/admin/clients','/admin/team-map','/admin/posting','/admin/posted',f'/admin/posted?brand={k}','/admin/planner','/admin/settings','/admin/earnings','/admin/projects','/admin/messages']
ax=open('/tmp/axe/node_modules/axe-core/axe.min.js').read(); seen={}
with sync_playwright() as pw:
    b=pw.chromium.launch()
    for th in ('dark','light'):
        c=b.new_context(viewport=dict(width=1280,height=1000),reduced_motion='reduce'); c.add_init_script(f"localStorage.setItem('fm_style',localStorage.getItem('fm_style')||'classic');localStorage.setItem('fm_tour','1');localStorage.setItem('fm_token','{tk['admin']}');localStorage.setItem('fm_look','{th}')"); g=c.new_page()
        for p in P:
            g.goto('http://localhost:5173'+p); g.wait_for_timeout(1500); g.evaluate(ax)
            r=g.evaluate("axe.run(document,{runOnly:['color-contrast']}).then(r=>r.violations.flatMap(v=>v.nodes.map(n=>[n.target.join(' ').slice(-70),n.any[0]?.data?.contrastRatio,n.any[0]?.data?.fgColor,n.any[0]?.data?.bgColor,n.html.replace(/<[^>]+>/g,'').slice(0,24)])))")
            for x in r:
                key=(th,x[2],x[3]); seen.setdefault(key,[0,x,p]); seen[key][0]+=1
for k_,v in sorted(seen.items(),key=lambda z:-z[1][0]): print(k_,v[0],v[1],v[2])
print('kinds',len(seen))
