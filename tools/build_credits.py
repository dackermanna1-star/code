"""Collects tools/credits/*.json into assets/credits.json (in-game screen) and CREDITS.md."""
import json,os
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..');J=lambda k:json.load(open(f'{R}/tools/credits/{k}.json'))
CH=[('Elvaerwyn','CC BY','hooded jacket, disco pants, trousers, short trousers, shirt and tie, tank shirt, straight-leg jeans'),('Mindfront (Sweden)','CC BY 4.0','trousers 01 and 02, lusekofta sweater, knitted sweater, tank top, oxford shoes, biker boots'),('punkduck','CC BY 3.0 / 4.0','tight jeans, classic jeans, running shoes'),('culturalibre','CC BY','sneakers'),('MRT (toigo)','CC0','halter dress, gloves, bob, wool pants, tucked T-shirt, fisherman sweater, flats, baseball cap'),('Drednicolson','CC BY','short-tail camouflage T-shirt'),('Namuhekam','CC0','polo shirt'),('cortu','published in the MakeHuman community asset packs, no licence in the file','cargo pants, short messy hair'),('MakeHuman team','CC0','base mesh, skins, hair, suit, work suit, shoes')]
S=[('Characters',[f'{a}: {w} ({l}). Restyled, bloodied, simplified' for a,l,w in CH],'Built with MakeHuman / MPFB from its community asset packs: http://www.makehumancommunity.org/'),
('Motion capture',['100STYLE dataset by Ian Mason, Sebastian Starke and Taku Komura (CC BY 4.0). Retargeted, trimmed, blended','CMU Graphics Lab Motion Capture Database, mocap.cs.cmu.edu, created with funding from NSF EIA-0196217. Retargeted, trimmed'],'100STYLE: https://zenodo.org/records/8127870')]
def fmt(rows,md):
    seen={}
    for r in rows:
        if r['license']=='Original work'or r['author'].startswith('Original work'):continue
        k=(r['title'],r['author'],r['license']);seen.setdefault(k,r)
    return [f"{'['+t.replace('[','(').replace(']',')')+']('+r['url']+')' if md else t}, {a} ({l})" for (t,a,l),r in sorted(seen.items(),key=lambda x:(x[0][2]=='CC0 1.0',x[0][1].lower(),x[0][0]))]
G=[('Weapons and vehicles','guns_cars','Re-oriented, rescaled, split into parts, simplified, textures recompressed.'),('Props','props','Simplified, rescaled, re-oriented, textures downsized.'),('Sound','audio','Trimmed, pitched, filtered and layered with other sources. From Freesound unless noted.')]
E=[('Surfaces and skies',['Poly Haven (CC0): asphalt, concrete, wood, roofing and other surfaces, skies','ambientCG (CC0): road, grass and other surfaces, maple and oak leaves','Shop signs, murals and posters were drawn for the game with open fonts (SIL OFL 1.1 and Apache 2.0) from Google Fonts by way of Fontsource'],'https://polyhaven.com, https://ambientcg.com'),('Software and type',['three.js (MIT)','meshoptimizer decoder by Arseny Kapoulkine (MIT)','Overpass and Overpass Mono by Delve Withrington, Dave Bailey and Thomas Jockin (SIL OFL 1.1)'],'')]
js=[{'title':t,'items':i} for t,i,_ in S]+[{'title':t,'items':fmt(J(k),False)} for t,k,_ in G]+[{'title':t,'items':i} for t,i,_ in E]
json.dump(js,open(f'{R}/assets/credits.json','w'),ensure_ascii=False,separators=(',',':'))
md=['# Credits','','No Outlet is built on work that other people shared freely. Everything below was modified for the game.','','CC BY licences: https://creativecommons.org/licenses/by/4.0/ and https://creativecommons.org/licenses/by/3.0/','']
for t,i,n in S:md+=[f'## {t}','',n,'']+['- '+x for x in i]+['']
for t,k,n in G:md+=[f'## {t}','',n,'']+['- '+x for x in fmt(J(k),True)]+['']
for t,i,n in E:md+=[f'## {t}','']+([n,''] if n else [])+['- '+x for x in i]+['']
open(f'{R}/CREDITS.md','w').write('\n'.join(md))
print({x['title']:len(x['items']) for x in js})
