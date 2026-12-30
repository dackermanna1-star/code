"""Hand-annotated rig points (source pixels). head box, mouth centre, erase ellipse, eyes, foot, neck."""
import json
R='/tmp/claude-0/s/580219458783/scratchpad'
A={
'wendell':{'stand':1.93,'1':dict(head=[183,112,402,330],mouth=[285,271],er=[60,29],ec=[287,275],eyes=[[252,216,17,15],[324,216,17,15]],foot=[288,535],neck=[288,322,50])},
'denise':{'stand':4.0,'1':dict(head=[222,60,352,200],mouth=[302,174],er=[13,6],ec=[302,174],eyes=[[258,127,9,6],[302,123,15,8]],foot=[290,540],neck=[312,215,60])},
'gary':{'stand':3.32,'1':dict(head=[208,58,350,235],mouth=[286,200],er=[63,26],ec=[287,202],eyes=[[317,135,26,26]],foot=[290,530],neck=[285,235,40])},
'barb':{'stand':3.4,'1':dict(head=[212,158,362,288],mouth=[288,250],er=[46,19],ec=[288,254],eyes=[[258,206,14,12],[321,206,14,12]],foot=[290,533],neck=[288,292,30])},
'coffin':{'stand':2.9,'1':dict(head=[202,100,378,285],mouth=[298,218],er=[32,16],ec=[298,222],eyes=[[257,139,14,12],[317,134,14,12]],foot=[295,538],neck=[290,285,40])},
'doctor':{'stand':6.72,'1':dict(head=[253,46,325,200],mouth=[288,144],er=[16,12],ec=[289,147],eyes=[[276,94,8,6],[307,94,8,6]],foot=[285,532],neck=[288,200,40])},
'craig':{'stand':.82,'1':dict(head=[115,57,590,447],mouth=[353,365],er=[22,12],ec=[353,365],eyes=[[286,198,40,38],[417,198,37,37]],foot=[355,445],neck=[355,440,300])},
'harold':{'stand':2.84,'1':dict(head=[288,92,458,275],mouth=[342,250],er=[42,18],ec=[343,250],eyes=[[325,179,15,16],[383,184,18,18]],foot=[330,575],neck=[355,285,30])},
'karen':{'stand':3.18,'1':dict(head=[212,110,370,275],mouth=[286,209],er=[40,20],ec=[286,210],foot=[295,530],neck=[290,275,35])},
'timmy':{'stand':2.41,'1':dict(head=[185,65,378,320],mouth=[285,248],er=[25,9],ec=[285,248],eyes=[[254,195,9,10],[309,195,9,10]],foot=[290,530],neck=[287,310,40])},
}
exec(open(f'{R}/tools/rigposes.py').read())
json.dump(A,open(f'{R}/art/rig.json','w')); print({c:len(d)-1 for c,d in A.items()})
