import sys; sys.path.insert(0,'/home/claude/ink'); from look import *
sty,ph,th,set_=sys.argv[1],sys.argv[2]=='p',sys.argv[3],sys.argv[4]; st=lambda g:(g.evaluate(f"localStorage.setItem('fm_style','{sty}')"),g.reload(),g.wait_for_timeout(2300)); k=[l['key'] for l in get('/board')['lists'] if l['name']=='Example Grill'][0]; A='/admin'
P={'1':['','/work','/trello','/tasks','/planner','/posting','/posted',f'/brands/{k}'],'2':['/crew','/team-map','/messages','/teamchat','/overview','/reports','/settings','/clients']}[set_]
j=[('admin',A+p,st) for p in P]
if ph and set_=='2': j[-1]=('admin',A,st,lambda g:g.locator('[data-tour=menu]:visible').click())
shots(j,ph,th,'/tmp/b.jpg',4 if ph else 3)
