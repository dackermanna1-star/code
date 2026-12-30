"""title storyboard -> title_seq.json ; durations come from the sung lines (see T)"""
import json
R='/tmp/claude-0/s/580219458783/scratchpad/tools/'
T=json.load(open(R+'title_times.json')) if __import__('os').path.exists(R+'title_times.json') else dict(thread=3.4,sink=2.6,coffee=2.6,house=2.6,chair=2.6,finger=2.6,corridor=2.6,drawers=2.3,dish=2.3,tag=3.2)
def name(n,sub,x,y,al='l',t0=.35,**k):
    return [dict(s=n,x=x,y=y,al=al,sz=64,tr=.44,t0=t0,**k),dict(s=sub,x=x+(3 if al=='l' else -3),y=y+94,al=al,sz=43,tr=.18,t0=t0+.35,op=1.)]
S=[
dict(plate='thread',z=[1.0,1.09],c=[.5,.5],drift=[0,-70],txt=[dict(s='COFFIN & SON',x=925,y=505,al='r',sz=40,tr=.36,t0=.7),dict(s='REGRETS TO PRESENT',x=1108,y=505,al='l',sz=40,tr=.36,t0=1.25)],fade=.7,sfx=[['creak2',.12,1.9]]),
dict(plate='sink',z=[1.0,1.07],c=[.5,.5],th=[dict(P=[[-.02,.53],[.12,.60],[.27,.55],[.41,.47],[.497,.352],[.512,.352],[.56,.46],[.66,.50],[.80,.44],[.92,.40],[1.03,.46]],draw=1.5,w=10)],txt=name('WENDELL','thrilled to be here',170,845),sfx=[['drip1',.3,.3]]),
dict(plate='coffee',z=[1.08,1.0],c=[.5,.52],th=[dict(P=[[-.03,.47],[.10,.62],[.22,.72],[.33,.655],[.42,.62],[.55,.66],[.615,.72],[.67,.83],[.79,.885],[.91,.83],[1.03,.70]],draw=1.5,w=15,hide=[[[.362,.50],[.597,.50],[.592,.62],[.555,.76],[.51,.825],[.44,.825],[.40,.75],[.375,.63]]])],txt=name('DENISE','under protest',1180,250)),
dict(plate='house',z=[1.02,1.12],c=[.46,.52],gain=1.18,th=[dict(P=[[-.03,.72],[.10,.82],[.22,.78],[.31,.70],[.36,.63],[.398,.585]],draw=2.0,w=8,w2=2.4,a=1.5,sh=.4)],txt=name('HAROLD PINKUS','for now',1040,800)),
dict(plate='chair',z=[1.0,1.08],c=[.52,.5],gain=1.12,th=[dict(P=[[-.03,.88],[.10,.95],[.24,.90],[.38,.955],[.49,.91],[.545,.80],[.565,.64],[.585,.525],[.625,.62],[.66,.79],[.80,.875],[.90,.95],[1.03,.86]],draw=1.7,w=10)],txt=name('BARB','wants it back',170,250)),
dict(plate='finger',z=[1.0,1.06],c=[.5,.5],th=[dict(P=[[.722,.768],[.757,.812],[.805,.872],[.87,.905],[.95,.86],[1.04,.73]],draw=1.0,w=9.5,w2=13,sh=.3,g=1.3,join=70,crisp=60)],txt=name('CREATED BY','no one who will admit it',150,175)),
dict(plate='corridor',z=[1.0,1.16],c=[.517,.55],th=[dict(P=[[.44,1.05],[.50,.93],[.56,.85],[.51,.78],[.485,.725],[.52,.69],[.518,.655]],draw=1.8,w=16,w2=3.5,a=1.5,sh=.6)],txt=name('THE DOCTOR','will see you now',170,800)),
dict(plate='drawers',z=[1.0,1.07],c=[.51,.5],th=[dict(P=[[-.03,.24],[.12,.40],[.27,.43],[.40,.37],[.475,.45],[.50,.53],[.51,.58]],draw=1.3,w=10,hide=[[[.448,.523],[.586,.523],[.592,.605],[.45,.605]]])],txt=name('GARY','unfortunately',1370,800)),
dict(plate='dish',z=[1.12,1.0],c=[.515,.55],th=[dict(P=[[.52,-.04],[.512,.2],[.522,.45],[.512,.62],[.50,.69],[.47,.71],[.495,.735],[.54,.735],[.565,.71],[.53,.69],[.485,.70],[.50,.725],[.535,.725]],draw=1.25,lin=1,w=9,a=2)],txt=name('CRAIG','as himself',200,800,t0=0.,t1=1.35)),
dict(plate='tag',z=[1.0,1.08],c=[.5,.52],th=[dict(P=[[.700,.394],[.717,.364],[.76,.325],[.82,.30],[.92,.345],[1.04,.29]],draw=1.1,w=15.5,w2=17,sh=.35,g=1.2,join=60,crisp=50)],tag=dict(q=[[.358,.618],[.492,.482],[.63,.572],[.502,.716]],s='YOU',t0=1.6,dur=.65),txt=[dict(s='and, eventually,',x=170,y=230,sz=60,tr=.3,t0=.3)],sfx=[['cloth1',.25,1.6]]),
]
for e in S: e['d']=T[e['plate']]
json.dump(S,open(R+'title_seq.json','w'))
