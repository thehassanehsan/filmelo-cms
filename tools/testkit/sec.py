import json,urllib.request as u,urllib.error,random
A='http://localhost:5000/api'; op=u.build_opener(u.ProxyHandler({}))
def c(m,p,b=None,t=None,**h):
    r=u.Request(A+p,method=m,data=json.dumps(b).encode() if b is not None else None,headers={'Content-Type':'application/json',**({'Authorization':'Bearer '+t} if t else {}),**h})
    try: x=op.open(r); return x.status,json.load(x)
    except urllib.error.HTTPError as e: return e.code,json.load(e)
n=ok_=0
def ok(name,v,info=''):
    global n,ok_; n+=1; ok_+=bool(v)
    if not v: print('FAIL',name,info)
S=c('POST','/auth/register',dict(name='X Y',email='x@y.co',password='password1',role='admin')); ok('register is pending',S==(201,{'pending':True}),S)
ok('pending cannot login',c('POST','/auth/login',dict(email='x@y.co',password='password1'))[0]==403)
ok('attacker hijack blocked',c('POST','/auth/login',dict(email='thehassanehsan@gmail.com',password='attacker1'))[0]==401)
s,adm=c('POST','/auth/login',dict(email='Admin@filmelo.com',password='Filmelo@2025')); ok('old admin works before setup',s==200,adm); AT=adm['token']
ok('bad setup token',c('POST','/auth/setup',dict(token='a'*64,password='longenough1'))[0]==400)
tok='local-test-setup'
ok('setup refuses leaked pw',c('POST','/auth/setup',dict(token=tok,password='Filmelo@2025'))[0]==400)
s,sup=c('POST','/auth/setup',dict(token=tok,password='my-own-pass-1')); ok('setup',s==200 and sup['user']['is_super'],sup); ST=sup['token']
ok('setup single use',c('POST','/auth/setup',dict(token=tok,password='my-own-pass-2'))[0]==400)
ok('old password dead',c('POST','/auth/login',dict(email='admin@filmelo.com',password='Filmelo@2025'))[0]==401)
ok('old session dead',c('GET','/auth/me',t=AT)[0]==401)
us=c('GET','/users',t=ST)[1]; aid=next(x['id'] for x in us if x['email']=='admin@filmelo.com')
ok('super resets partner pw',c('PUT',f'/users/{aid}',dict(new_password='partner-pass-9'),ST)[0]==200); AT=c('POST','/auth/login',dict(email='admin@filmelo.com',password='partner-pass-9'))[1]['token']
sid=sup['user']['id']
ok('admin cannot touch super',c('PUT',f'/users/{sid}',dict(role='client'),AT)[0]==403 and c('PUT',f'/users/{sid}',dict(new_password='hackhack1'),AT)[0]==403 and c('DELETE',f'/users/{sid}',t=AT)[0]==403)
ok('super flag not leaked',not any('is_super' in x for x in c('GET','/users',t=AT)[1]))
def mk(name,role): e=f'{name}@t.co'; r=c('POST','/users',dict(name=name.title()+' User',email=e,password='password1',role=role),AT); return r[1]['id'],c('POST','/auth/login',dict(email=e,password='password1'))[1]['token']
pid,PT=mk('pro','professional'); p2,P2=mk('protwo','professional'); cid,CT=mk('client','client'); hid,HT=mk('secretclient','client')
pub=c('POST','/clients',dict(company_name='Public Grill',notes='internal!',phone='123',user_id=cid,logo_url='',email=''),AT)[1]; ok('client made',pub.get('id'),pub)
sec=c('POST','/clients',dict(company_name='Secret Cafe',user_id=hid),ST)[1]
ok('bad link refused',c('PUT',f"/clients/{pub['id']}",dict(logo_url='javascript:alert(1)'),AT)[0]==400)
P=lambda t,cl: c('POST','/projects',dict(title=t,client_id=cl,budget='500',due_date='',notes='int',member_ids=[pid]),ST)[1]
pp,ps,psh=P('Pub project',pub['id']),P('Secret cafe project',sec['id']),P('Hidden project',pub['id'])
T=lambda t,p: c('POST','/tasks',dict(title=t,project_id=p,assigned_to=pid,monetary_value=100,due_date='2099-01-01'),ST)[1]
tp,ts,th=T('Pub task',pp['id']),T('Secret task',ps['id']),T('Hidden task',psh['id'])
for p,cl,nm in ((pp,pub,'Pub'),(ps,sec,'Secret'),(psh,pub,'Hidden')):
    c('POST','/deliverables',dict(title=nm+' film',client_id=cl['id'],project_id=p['id'],video_link='https://youtu.be/abcdefghijk'),ST); c('POST','/reports',dict(title=nm+' report',type='monthly',client_id=cl['id'],project_id=p['id'],status='published',content={'reach':'5'}),ST); iv=c('POST','/invoices',dict(client_id=cl['id'],project_id=p['id'],amount=100,due_date='2020-01-01'),ST)[1]; c('PUT','/invoices/'+iv['id'],dict(status='paid',paid_date='2026-01-01'),ST) if nm!='Pub' else None
d1=c('POST','/sales',dict(company_name='Public deal',value=''),AT)[1]; d2=c('POST','/sales',dict(company_name='Secret deal'),ST)[1]
for t in (tp,ts,th): c('PUT','/tasks/'+t['id'],dict(status='done'),PT)
before=c('GET',f'/tasks/earnings/{pid}',t=PT)[1]
logs0=len(c('GET','/activity',t=ST)[1])
for k,i in (('client',sec['id']),('project',psh['id']),('deal',d2['id'])):
    ok('non-super cannot hide',c('PUT',f'/private/{k}/{i}',dict(hidden=True),AT)[0]==404); r=c('PUT',f'/private/{k}/{i}',dict(hidden=True),ST); ok('hide '+k,r[0]==200,r)
bad=['Secret','Hidden']
# ---- ORION, brands, posting
def feed(brands,tk='cd'*32): return c('POST','/orion/feed',dict(v=1,brands=brands),tk)
def ob(key,name,trello='List',**k): return dict(key=key,name=name,trello=trello,posting='Tue · Fri',ig=key,note='MYNOTE',flag='MYFLAG',ads=dict(budget=555,spentMonth=44,active=['adx']),posts=[dict(id='1',at='2026-12-16T10:00:00Z',type='Reel',caption='cap',url='javascript:alert(1)',picture='https://a.b/c.jpg',views=3)],project=dict(name='Project',done=1,total=2,url='https://trello.com/x',items=[dict(name='i1',status='DONE')]),**k)
ok('feed without token',c('POST','/orion/feed',{})[0]==401); ok('feed waits for approval',feed([ob('a','Public Grill')])[0]==403); ok('nothing kept',all(not b['linked'] for b in c('GET','/brands',t=ST)[1]))
for t in (AT,PT,CT): ok('only super sees link',c('GET','/orion/link',t=t)[0]==404 and c('POST','/orion/link',dict(fingerprint='x'),t)[0]==404 and c('DELETE','/orion/link',t=t)[0]==404)
pend=c('GET','/orion/link',t=ST)[1]['pending']; ok('wrong fingerprint',c('POST','/orion/link',dict(fingerprint='0'*64),ST)[0]==409); ok('approve',c('POST','/orion/link',dict(fingerprint=pend['fingerprint']),ST)[0]==200)
r=feed([ob('a','Public Grill NJ'),ob('b','Other Place'),ob('s','Hidden Solo','')]); ok('feed kept',r==(200,{'ok':True,'brands':3}),r); ok('other sender refused',feed([ob('z','Evil')],'ee'*32)[0]==403 and not any(b['name']=='Evil' for b in c('GET','/brands',t=ST)[1])); c('DELETE','/orion/link',t=ST) if 0 else None
B={b['name']:b for b in c('GET','/brands',t=ST)[1]}; ok('matched to client',B['Public Grill']['linked'] and B['Public Grill']['client_id']==pub['id'],B.keys()); ok('non-team brand private',B['Hidden Solo']['is_private'] and not B['Other Place']['is_private'])
ok('bad link dropped',c('GET','/brands/'+B['Public Grill']['id'],t=ST)[1]['posts'][0]['url']=='')
[c('PUT',f"/clients/{B[z]['client_id']}/people",dict(user_id=x,on=True),ST) for z in B for x in (pid,p2)]
pb=c('GET','/brands',t=PT)[1]; ab=c('GET','/brands',t=AT)[1]; ok('pro sees no money/notes',all('ads' not in b and 'note' not in b and 'flag' not in b for b in pb) and 'MYNOTE' not in json.dumps(pb)); ok('admin sees ads not notes',all('ads' in b for b in ab) and 'MYNOTE' not in json.dumps(ab)+json.dumps(c('GET','/brands/'+B['Public Grill']['id'],t=AT)[1]))
ok('client blocked from brands',c('GET','/brands',t=CT)[0]==403 and c('GET','/posting?from=2026-12-14',t=CT)[0]==403)
gid=B['Public Grill']['id']; hid_=B['Hidden Solo']['id']; w=lambda t:c('GET','/posting?from=2026-12-14&days=14',t=t)[1]; import datetime as _d; _t=_d.date.today(); FRI=str(_t+_d.timedelta((4-_t.weekday())%7+7)); WED=str(_t+_d.timedelta((2-_t.weekday())%7+7)); soon=lambda t:c('GET',f'/posting?from={_t}&days=21',t=t)[1]
for t in (AT,PT): ok('private brand closed',c('GET','/brands/'+hid_,t=t)[0]==404 and c('PUT',f'/posting/{hid_}/2026-12-22',dict(checks=dict(story=True)),t)[0]==404 and c('POST',f'/posting/{hid_}/2026-12-22/move',dict(to='2026-12-23'),t)[0]==404 and not any(s['brand_id']==hid_ for s in w(t)['slots']))
ok('pro cannot change brand',c('PUT','/brands/'+gid,dict(posting_days=[1]),PT)[0]==403 and c('PUT','/posting/checklist',dict(items=[dict(label='x')]),PT)[0]==403)
sl=lambda d,t=AT:next((s for s in w(t)['slots'] if s['brand_id']==gid and s['date']==d),None); ok('tue+fri planned',any(s['brand_id']==gid and s['date']==FRI for s in soon(AT)['slots']) and not any(s['brand_id']==gid and s['date']==WED for s in soon(AT)['slots']),[s['date'] for s in w(AT)['slots'] if s['brand_id']==gid]); ok('ORION ticks live',sl('2026-12-16')['checks']['live']['done'] and not sl('2026-12-16')['planned'])
r=c('PUT',f'/posting/{gid}/2026-12-22',dict(checks=dict(story=True,bogus=True),title='Reel A'),PT)[1]; ok('tick saved with name',r['checks']['story']['done'] and r['checks']['story']['by']=='Pro User' and 'bogus' not in r['checks'] and r['title']=='Reel A',r)
c('PUT',f'/posting/{gid}/2026-12-22',dict(checks=dict(thumbnail=True)),AT); ok('ticks add up',set(sl('2026-12-22')['checks'])=={'story','thumbnail'}); c('PUT',f'/posting/{gid}/2026-12-22',dict(checks=dict(story=False)),AT); ok('untick',not sl('2026-12-22')['checks']['story']['done'])
ok('bad url/date',c('PUT',f'/posting/{gid}/2026-12-22',dict(post_url='javascript:1'),AT)[0]==400 and c('PUT',f'/posting/{gid}/2026-02-31',{},AT)[0]==400 and c('GET','/posting?from=x',t=AT)[0]==400)
ok('move',c('POST',f'/posting/{gid}/2026-12-22/move',dict(to='2026-12-23'),PT)[0]==200 and sl('2026-12-22')['status']=='skipped' and sl('2026-12-23')['title']=='Reel A' and sl('2026-12-23')['checks']['thumbnail']['done']); ok('move onto taken',c('POST',f'/posting/{gid}/2026-12-25/move',dict(to='2026-12-23'),PT)[0]==409)
c('PUT','/brands/'+gid,dict(posting_days=[3,3,1]),AT); feed([ob('a','Public Grill NJ'),ob('b','Other Place')]); ok('own days survive a feed',c('GET','/brands/'+gid,t=AT)[1]['posting_days']==[1,3])
items=c('GET','/posting?from=2026-12-14',t=AT)[1]['checklist']; r=c('PUT','/posting/checklist',dict(items=items[:2]+[dict(label='New step')]),AT); ok('checklist edit',r[0]==200 and len(r[1])==3 and r[1][0]['id']=='live',r); ok('empty checklist refused',c('PUT','/posting/checklist',dict(items=[]),AT)[0]==400)
for s_ in r[1]: c('PUT',f'/posting/{hid_}/2026-12-22',dict(checks={s_['id']:True}),ST)
ok('every brand has a client',all(b['client_id'] for b in c('GET','/brands',t=ST)[1]) and B['Hidden Solo']['client_id']); solo=B['Hidden Solo']['client_id']
c('PUT','/private/client/'+solo,dict(hidden=False),ST); ok('unhide brand',any(b['id']==hid_ for b in c('GET','/brands',t=AT)[1])); feed([ob('s','Hidden Solo','')]); ok('feed never re-hides',any(b['id']==hid_ for b in c('GET','/brands',t=AT)[1])); c('PUT','/private/client/'+solo,dict(hidden=True),ST)
# ---- replacement by ORION
import subprocess
arch=c('GET','/brands/archive',t=AT)[1]; ok('old work archived',any(x['name']=='Pub project' for x in arch['project']) and arch['replaced_at'],arch)
def back(): 
    for k in('client','project'):
        for x in c('GET','/brands/archive',t=ST)[1][k]: c('PUT',f"/brands/archive/{k}/{x['id']}",dict(archived=False),ST)
ok('private ones stay out of others archive','Secret' not in json.dumps(arch) and 'Hidden' not in json.dumps(arch),arch); ok('pro/client no archive',c('GET','/brands/archive',t=PT)[0]==403 and c('GET','/brands/archive',t=CT)[0]==403 and c('PUT',f"/brands/archive/client/{pub['id']}",dict(archived=True),PT)[0]==403); ok('admin cannot touch private archive',c('PUT',f"/brands/archive/client/{sec['id']}",dict(archived=False),AT)[0]==404)
ok('money untouched',len(c('GET','/invoices',t=ST)[1])==3 and sum(float(x['earned']) for x in c('GET',f'/tasks/earnings/{pid}',t=PT)[1])>=0); n0=len(c('GET','/tasks',t=ST)[1]); back(); ok('bring back restores',any(x['id']==sec['id'] for x in c('GET','/clients',t=ST)[1]) and len(c('GET','/projects',t=ST)[1])>=3)
it=lambda *a:[dict(name=n,status=s) for n,s in a]
def tr(items,done=0): return ob('a','Public Grill NJ',cards=[dict(id='k',name='Project December',url='https://trello.com/c/k1',items=items,checklist=dict(done=done,total=3)),dict(id='m',name='Brand kit',url='https://trello.com/c/k2')])
pj=lambda t=AT:[x for x in c('GET','/projects',t=t)[1] if x['title']=='Project December']; tk_=lambda: [x for x in c('GET','/tasks',t=AT)[1] if x['project_title']=='Project December']
feed([tr(it(('One','DONE'),('Two','EDIT'),('Three','')))]); ok('trello project made',len(pj())==1 and [(x['title'],x['status']) for x in tk_()]==[('One','done'),('Two','in_progress'),('Three','todo')] or sorted((x['title'],x['status']) for x in tk_())==[('One','done'),('Three','todo'),('Two','in_progress')],tk_()); feed([tr(it(('One','DONE'),('Two','EDIT'),('Three','')))]); ok('second feed adds nothing',len(pj())==1 and len(tk_())==3)
two=next(x for x in tk_() if x['title']=='Two'); thr=next(x for x in tk_() if x['title']=='Three'); c('PUT','/tasks/'+two['id'],dict(status='review',assigned_to=pid,monetary_value=40),AT); feed([tr(it(('One','DONE'),('Two','EDIT'),('Three','')))]); ok('move here is kept',next(x for x in tk_() if x['id']==two['id'])['status']=='review')
feed([tr(it(('One','DONE'),('Two renamed','DONE'),('Three','')))]); x2=next(x for x in tk_() if x['id']==two['id']); ok('trello change wins, work kept',x2['status']=='done' and x2['title']=='Two renamed' and x2['assigned_to']==pid and float(x2['monetary_value'])==40 and x2['completed_at'],x2)
feed([tr(it(('One','DONE')),3)]); l=tk_(); ok('removed items: paid one stays, untouched one goes',any(x['id']==two['id'] for x in l) and not any(x['id']==thr['id'] for x in l) and pj()[0]['status']=='completed',[x['title'] for x in l])
ok('client portal hides trello projects',not any(x['title']=='Project December' for x in c('GET','/projects',t=CT)[1]) and 'Project December' not in json.dumps(c('GET','/dashboard/client',t=CT)[1]))
c('POST','/orion/feed',dict(v=2,brands=[tr([])],board=[dict(name='List',cards=[dict(id='k',name='Seen card',url='https://trello.com/c/seen'),dict(id='k2',name='Bad link',url='javascript:x')]),dict(name='Loose',cards=[dict(name='Loose card',url='https://trello.com/c/loose')]),dict(name='Solo list',cards=[dict(name='Hidden Solo card',url='https://trello.com/c/hs')])]),'cd'*32)
bt=c('GET','/board',t=AT); bp=c('GET','/board',t=PT); J=json.dumps(bt[1]); ok('board',bt[0]==200 and 'Seen card' in J and 'Loose card' in J and 'javascript' not in J,J[:200]); ok('pro sees only brand lists',all(l['brand'] for l in bp[1]['lists']) and 'Loose card' not in json.dumps(bp[1]) and 'Seen card' in json.dumps(bp[1]),bp); ok('client no board',c('GET','/board',t=CT)[0]==403 and c('GET','/brands/videos',t=CT)[0]==403)
feed([tr([]),ob('s','Hidden Solo','HL')]); c('POST','/orion/feed',dict(v=2,brands=[tr([]),ob('s','Hidden Solo','HL')],board=[dict(name='HL',cards=[dict(name='Hidden thing',url='https://trello.com/c/ht')])]),'cd'*32); ok('private brand list hidden','Hidden' not in json.dumps(c('GET','/board',t=AT)[1]) and 'Hidden' in json.dumps(c('GET','/board',t=ST)[1]))
paths=['/board','/brands/videos','/brands/archive','/brands','/posting?from=2026-12-14&days=14','/clients','/projects','/tasks','/deliverables','/reports','/invoices','/sales','/activity','/dashboard/stats','/export/monthly?year=2026&month=12','/export/monthly?year=2026&month=12&private=1','/users','/messages/allowed-contacts','/messages/conversations','/notifications','/dashboard/client',f'/tasks/earnings/{pid}','/accounting','/dailyreports','/teamchat','/drive']
for who,t in (('admin',AT),('pro',PT),('pro2',P2),('client',CT)):
    for p in paths:
        s,j=c('GET',p,t=t); x=json.dumps(j); ok(f'{who} {p} leak',not any(w in x for w in bad) and 'is_hidden' not in x and 'is_private' not in x and s!=500,(s,[x[max(0,x.find(w)-80):x.find(w)+40] for w in bad if w in x]))
s,j=c('GET','/projects',t=ST,**{'X-View-As':'team'}); ok('view as team',not any(w in json.dumps(j) for w in bad))
x=json.dumps(c('GET','/projects',t=ST)[1]); ok('super sees all','Secret' in x and 'Hidden' in x and 'is_private' in x)
for who,t in (('admin',AT),('pro',PT),('client',CT)):
    for p in (f"/clients/{sec['id']}",f"/projects/{ps['id']}",f"/projects/{psh['id']}",f"/tasks/{ts['id']}",f"/tasks/{th['id']}"): r=c('GET',p,t=t); ok(f'{who} direct {p[:9]}',r[0] in(403,404),r)
for m,p,b in (('PUT',f"/projects/{ps['id']}",{'title':'z'}),('DELETE',f"/clients/{sec['id']}",None),('DELETE',f"/tasks/{th['id']}",None),('POST','/tasks',dict(title='q',project_id=ps['id'])),('POST','/invoices',dict(client_id=sec['id'],amount=5)),('POST','/projects',dict(title='q',client_id=sec['id'])),('GET','/private',None),('PUT',f"/sales/{d2['id']}",{'notes':'x'})): r=c(m,p,b,AT); ok(f'admin {m} {p[:12]} blocked',r[0] in (400,403,404),r)
aft=c('GET',f'/tasks/earnings/{pid}',t=PT)[1]; tot=lambda l:sum(float(t['earned']) for t in l); ok('pay unchanged when hidden',tot(before)==300 and tot(aft)==340,(tot(before),tot(aft))); ok('names masked',sum(t['title']=='Private work' for t in aft)==2)
ok('hidden client keeps own portal','Secret Cafe' in json.dumps(c('GET','/dashboard/client',t=HT)[1]))
st,sa=c('GET','/dashboard/stats',t=ST)[1],c('GET','/dashboard/stats',t=AT)[1]; ok('revenue only paid',st['revenue']==200 and sa['revenue']==0,(st['revenue'],sa['revenue']))
iv=c('GET','/invoices',t=AT)[1]; ok('overdue worked out',iv[0]['status']=='overdue'); ok('client invoice has no amount','amount' not in c('GET','/invoices',t=CT)[1][0])
last=c('GET','/invoices',t=ST)[1]; c('DELETE','/invoices/'+last[1]['id'],t=ST); ok('invoice after delete',c('POST','/invoices',dict(client_id=pub['id'],amount=9),AT)[0]==201)
j=json.dumps(c('GET','/dashboard/client',t=CT)[1])+json.dumps(c('GET','/clients',t=CT)[1])+json.dumps(c('GET','/projects',t=CT)[1]); ok('client gets no notes/budget','internal!' not in j and 'budget' not in j and '"notes"' not in j)
ok('client blocked',all(c('GET',p,t=CT)[0]==403 for p in ('/tasks','/teamchat','/drive','/dashboard/stats','/activity')))
ok('pro cannot see others pay',c('GET',f'/tasks/earnings/{p2}',t=PT)[0]==403)
c('PUT','/tasks/'+tp['id'],dict(monetary_value=9999,due_date='2100-01-01',status='review'),PT); t=c('GET','/tasks/'+tp['id'],t=AT)[1]; ok('pro cannot change pay',float(t['monetary_value'])==100 and t['due_date']=='2099-01-01' and t['status']=='review',t)
ok('pro2 cannot touch',c('PUT','/tasks/'+tp['id'],dict(status='done'),P2)[0]==404)
t=c('PUT','/tasks/'+tp['id'],dict(description='',due_date=None,assigned_to=''),AT)[1]; ok('clear fields',t['due_date'] is None and t['assigned_to'] is None and t['project_title']=='Pub project',t)
r=c('PUT',f"/clients/{pub['id']}",dict(color='#ff0000',allowed_message_user_ids=[pid],logo_url='https://x.co/a.png',phone=''),AT)[1]; ok('client edit saves',r['color']=='#ff0000' and r['allowed_message_user_ids']==[pid] and r['phone'] is None and r['portal_email'],r)
m=c('POST','/messages',dict(receiver_id=p2,content='private words'),PT); ok('msg',m[0]==201,m); ok('forward theft blocked',c('POST','/messages',dict(receiver_id=pid,content='x',forwarded_from=m[1]['id']),CT)[0]==400)
ok('client msgs only allowed',c('POST','/messages',dict(receiver_id=p2,content='x'),CT)[0]==403 and c('POST','/messages',dict(receiver_id=pid,content='x'),CT)[0]==201)
lg=c('GET','/activity',t=ST)[1]; a1=[l for l in lg if l['action']=='login'][0]; c('PUT','/private/log/'+a1['id'],dict(visibility='hidden'),ST); ok('log hidden',a1['id'] not in json.dumps(c('GET','/activity',t=AT)[1])); a2=[l for l in lg if l['action']=='login'][1]; c('PUT','/private/log/'+a2['id'],dict(visibility='nameless'),ST); z=[l for l in c('GET','/activity',t=AT)[1] if l['id']==a2['id']][0]; ok('log nameless',z['user_name']=='Someone' and not z['user_id'],z); ok('super still sees log',a1['id'] in json.dumps(c('GET','/activity',t=ST)[1])); ok('admin cannot change logs',c('PUT','/private/log/'+a1['id'],dict(visibility='all'),AT)[0]==404)
ok('unhide',c('PUT',f"/private/client/{sec['id']}",dict(hidden=False),ST)[0]==200 and 'Secret Cafe' in json.dumps(c('GET','/clients',t=AT)[1]))
for i in range(230): c('POST','/teamchat',dict(content=f'm{i}'),PT) if i%1==0 else 0
ch=c('GET','/teamchat',t=PT)[1]; ok('newest chat shown',ch[-1]['content']=='m229' and len(ch)==200)
ok('bad id is 400',c('GET','/tasks/abc',t=AT)[0]==400)
c('PUT',f'/users/{p2}',dict(is_active=False),AT); ok('deactivated out at once',c('GET','/auth/me',t=P2)[0]==401)
r=[c('POST','/auth/login',dict(email='pro@t.co',password='no'))[0] for _ in range(12)]; ok('login slowed',r[-1]==429,r)
print(f'{ok_}/{n} passed')
