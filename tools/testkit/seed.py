exec(open('/home/claude/dbg.py').read().split("T=call")[0])
tok='local-test-setup'
T=call('POST','/auth/setup',dict(token=tok,password='my-own-pass-1'))['token']
def mk(n,e,r): i=call('POST','/users',dict(name=n,email=e if '@' in e else e+'@x.co',password='password1',role=r),T)['id']; return i,call('POST','/auth/login',dict(email=e if '@' in e else e+'@x.co',password='password1'))['token']
ppl=[mk(n,e+e+e+'@x.co','professional') for n,e in (('Ayesha Khan','a'),('Bilal Ahmed','b'),('Sara Malik','s'))]; cu,CT=mk('Client One','cl','client')
B=[('Example Grill','Restaurant'),('Sample Sweets Bakery','Bakery'),('Demo Dental Clinic','Dental'),('Placeholder Taqueria','Mexican')]
import itertools
st=['todo','in_progress','review','done']; pr=['low','medium','high','urgent']; k=0
for bi,(b,i) in enumerate(B):
    c=call('POST','/clients',dict(company_name=b,industry=i,contact_person='Contact Person',email=f'hello{bi}@example.com',phone='+1 555 0100',**({'user_id':cu} if bi==0 else {})),T)['id']
    for m in ('December reels','Menu launch campaign'):
        p=call('POST','/projects',dict(title=f'{m}',client_id=c,description='Short films and static designs for the month.',due_date='2026-12-30',budget=800,member_ids=[x[0] for x in ppl]),T)['id']
        for t in ('Edit the launch reel','Design four menu posts','Write captions for the week'):
            k+=1; x=call('POST','/tasks',dict(title=t,project_id=p,assigned_to=ppl[k%3][0],priority=pr[k%4],due_date=f'2026-12-{18+k%10}',planned_for=f'2026-12-{18+k%3}',monetary_value=40),T)['id']
            if k%4: call('PUT','/tasks/'+x,dict(status=st[k%4]),T)
        call('POST','/deliverables',dict(title=m+' cut 1',client_id=c,project_id=p,video_link='https://www.dropbox.com/s/x'),T)
    call('POST','/invoices',dict(client_id=c,amount=1200+bi*350,due_date='2026-12-%d'%(10+bi*5)),T); call('POST','/sales',dict(company_name=b+' upsell',value=2000,status='prospect'),T)
    call('POST','/reports',dict(title='November report',type='monthly',client_id=c,status='published',content=dict(reach='12000',impressions='40000')),T)
    call('POST','/accounting',dict(type='income' if bi%2 else 'expense',category='Retainer',description='Monthly retainer',amount=500+bi*90,entry_date='2026-12-0%d'%(bi+1)),T)
for n in range(8): call('POST','/teamchat',dict(content='Can you check the new cut before lunch?'),ppl[n%3][1])
call('POST','/dailyreports',dict(report_date='2026-12-17',tasks_completed='Edited two reels and exported the stories',projects_worked='Example Grill'),ppl[0][1])
open('/tmp/toks.json','w').write(json.dumps(dict(admin=T,professional=ppl[0][1],client=CT)))
# ORION's side, as the real worker would send it (made-up content)
import datetime as D
tk='ab'*32
def feed():
    try: return call('POST','/orion/feed',body,tk)
    except Exception as e: return e.code
now=D.datetime.now(D.timezone.utc); ago=lambda d,h=3:(now-D.timedelta(days=d,hours=h)).isoformat()
P=lambda n:[dict(id=f'p{i}',at=ago(i*3),type=['Reel','Post','Carousel'][i%3],caption=['Smoky, juicy and made to share','Weekend special is back','How we make it, start to finish'][i%3],url='https://www.instagram.com/p/x/',picture='',views=900+i*730,likes=40) for i in range(n)]
def B(key,name,trello,posting='Tue · Fri',**k): return dict(key=key,name=name,ig=key+'.demo',trello=trello,posting=posting,deliver='8 videos + 4 statics',note='Theme is rust orange',flag='',site='',followers=1936,picture='',project=dict(name='Project December',url='https://trello.com/c/x',done=3,total=8,items=[dict(name=n,status=s,posted=p) for n,s,p in (('First special','DONE',True),('Winter menu','DONE',False),('Review 1','EDIT',False),('Behind the counter','REV',False),('Lamb chops','',False))]),cards=[dict(id='c1',name='Project December',url='https://trello.com/c/x',due=ago(-9),done=False,labels=['Video'],checklist=dict(done=3,total=8)),dict(id='c2',name='Brand colours and logo',url='https://trello.com/c/y',due=None,done=True,labels=[],checklist=None)],posted=dict(total=5,reels=3,images=1,carousels=1,views=12400,follows=12,at=ago(0)),posts=P(7),ads=dict(budget=300,spentMonth=142.5,spentYesterday=9.4,active=['December reach'],verifiedAt=None),**k)
body=dict(v=1,trelloAt=ago(0),metaAt=ago(0),brands=[B('egrill','Example Grill House','Example'),B('dental','Demo Dental','Demo'),B('newb','Invented Noodle Bar','Noodle'),B('solo','Solo Services','',posting='Daily')])
body['brands'][1]['flag']='Card keeps asking for verification'
it=lambda *a:[dict(name=n,status=s) for n,s in a]
for b in body['brands']:
    b['cards'][0]['url']=b['project']['url']='https://trello.com/c/'+b['key']+'12'; b['cards'].append(dict(id=b['key']+'n',name='Project November',url='https://trello.com/c/'+b['key']+'11',due=ago(20),done=True,labels=[],comments=2,checklist=dict(done=4,total=4),items=it(('Iqbal special','DONE'),('Founders reel','DONE'))))
body['board']=[dict(name=b['trello'],cards=b['cards']) for b in body['brands'] if b['trello']]+[dict(name='Team notes',cards=[dict(id='z1',name='Camera checklist',url='https://trello.com/c/zz',labels=['Shoot'],comments=3)]),dict(name='Solo Private',cards=[])]
print('unapproved',feed()); l=call('GET','/orion/link',t=T); print(l); call('POST','/orion/link',dict(fingerprint=l['pending']['fingerprint']),T); print('approved',feed())
