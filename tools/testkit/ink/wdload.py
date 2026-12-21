import sys; sys.path.insert(0,'/home/claude/ink'); from look import *
L=json.load(open('/home/claude/private/work-list.json')); C='85ad04a7-041b-4ccd-8ab3-630dc36dc4c2'
def call(m,p,b,r='admin'):
    q=u.Request('http://localhost:5000/api'+p,json.dumps(b).encode(),{'Authorization':'Bearer '+tk[r],'Content-Type':'application/json'},method=m)
    try: return json.load(u.build_opener(u.ProxyHandler({})).open(q))
    except u.HTTPError as e: return e.code,e.read().decode()
C=[c['id'] for c in get('/clients') if c['company_name']=='Example Grill'][0]
if __name__=='__main__':
    r=call('POST',f'/work/{C}/list',{'topics':L['topics']}); print(r['added'] if isinstance(r,dict) else r); r=call('POST',f'/work/{C}/list',{'topics':L['topics']}); print('again',r['added'])
    print(call('PUT',f'/work/{C}',{'on':True})['client']); print(len(get('/work/mine','client')['topics']))
