import json,os,time,urllib.request,re
S='/tmp/claude-0/s/580219458783/scratchpad/sfx/'; cc=json.load(open(S+'cc0.json'))
P='''gasp:344415,333412 bedcreak:371023,400385 whoosh:402238,402204,395342,394099 kaching:400115 explosion:435414,361592 squish:402402,411034,413645,406071 exhale:398944,176913 doorslam:413274,412038,402465
thunder:394071,240791 stairs:425672,411540 drip:389693,388507 fridge:413566,434344 choirhit:394226,240745 skid:426021,131385,104026 scratch:431779,431774,431773 doorbell:417858,422668,151893 birds:414710,387980 chew:390800,398764,400504
clock:417593,418896 ratchet:433861,386208 bodyfall:332668,400188,405705 gulp:418853,320139 fart:435274,435288,435280,435264 burp:399761,399764,399767 ding:434627,411057 crowdscream:124022,219661 creak:389695,402464,394673 engine:389712,404975
run:397332,32939 smash:389804,208696,401619 horse:149024,347036,398091 fire:409742,400414,400409 foil:278113,337523,337521 disposal:70762,322047 boil:426355 horn:431841,433578 buzz:418898,390733 crickets:395222,428679 lick:344002,382673 pan:206151,398496
snore:432996 harp:415438,415433 gong:411370 cymbal:411365 bigimpact:430977,400997 spray:344664,164685 drumroll:424927 applause:418897,432329 roar:410343,401713 plate:394911,418513 organ:425992,205570 vinyl:431775 paper:405320,390864 microwave:422816,422814 meow:110010,401825 bark:270590 glassding:255654,396423 thump:389665,364790 rain:401719 mower:215992,431478 switch:249931 cloth:396429 steam:424971,405755'''
want={}
for tok in P.split():
    n,ids=tok.split(':')
    for i,x in enumerate(ids.split(',')): want[f'{n}{i+1}']=x
def dl(u,f):
    for k in range(5):
        try:
            d=urllib.request.urlopen(u,timeout=60).read(); open(f,'wb').write(d); return True
        except Exception as e:
            if '404' in str(e): print('404',u); return False
            time.sleep(12*(k+1))
    print('FAIL',u)
cred=[]
for n,x in want.items():
    sp,title,up,_,_=cc[x]; f=f'{S}raw/{n}.wav'; cred.append(f'{n}: "{title}" by {up} (freesound.org/s/{x}, CC0)')
    if not os.path.exists(f): dl(f'https://huggingface.co/datasets/Fhrozen/FSD50k/resolve/main/clips/{sp}/{x}.wav',f); time.sleep(.7)
t=json.load(urllib.request.urlopen('https://huggingface.co/api/datasets/flreey/sfxmint-cc0-sound-effects/tree/main/sample',timeout=60))
names=[a['path'] for a in t]; print(' '.join(os.path.basename(a)[:-4] for a in names))
open(S+'credits.txt','w').write('\n'.join(cred)); print('DONE',len(want))
