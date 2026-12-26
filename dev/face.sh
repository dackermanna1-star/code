#!/bin/bash
# close-ups of the girl under a soft key light: dev/face.sh out.png
L='g.lights.length=0;const%20P=g.player;for(const%20[a,b,c,r,I,q]%20of%20[[1.6,2.3,2.4,7,7.5,1],[-1.8,1.6,1.6,7,1.6,.8],[.3,2.2,-1.8,6,6,1]])g.lights.push({type:1,p:[P.x%2Ba,P.y%2Bb,c],r,I,c:[q,.95*q%2B.02,.88],spec:.7,wrap:.2,k:1,I0:I});g.looks.length=0;g.envK.forEach(e=>{e.k={...e.k,exposure:1.1,rain:0,fogP:[60,.001,.01,-99]}})'
B="ch=1&x=${X:-20}&sim=${SIM:-1.1}&ev=$L"
SH=1024 node "$(dirname "$0")/shots.cjs" "$1" "$B&cam=20.42,1.30,.72,20.05,1.262,.02,.40" "$B&cam=20.95,1.30,.10,20.06,1.262,0,.36" "$B&cam=20.06,1.32,1.0,20.03,1.262,0,.36" "$B&cam=20.3,.95,2.6,20.0,.74,0,.55" "$B&cam=19.2,1.35,.8,20.0,1.24,0,.40" "$B&cam=18.7,1.1,-1.8,20.0,.78,0,.52"
