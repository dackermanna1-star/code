#!/bin/bash
# PNG -> KTX2 (UASTC + RDO + zstd, or ETC1S where softness is fine). usage: encode_tex.sh TOKTX ATLAS TEX ASSETS [names...]
K=$1; A=$2; T=$3; O=$4; shift 4; mkdir -p $O; W=${*:-paint0 paint1 paint2 paint3 grime0 grime1 grime2 grime3 base_c base_n det0 det1 floor tex_c tex_n lab gprops}
u() { local n=$1 l=$2 d=$3; shift 3; $K --t2 --genmipmap --assign_oetf $n --encode uastc --uastc_quality 1 --uastc_rdo_l $l --uastc_rdo_d 8192 --zcmp 19 $d "$@"; }
for n in $W; do case $n in
  paint*) u srgb 1.6 $O/$n.ktx2 $A/$n.png ;;
  grime*) $K --t2 --genmipmap --assign_oetf linear --encode etc1s --clevel 1 --qlevel 200 $O/$n.ktx2 $A/$n.png ;;
  floor) u linear 1.2 $O/$n.ktx2 $T/$n.png ;;
  base_c) $K --t2 --genmipmap --assign_oetf srgb --encode uastc --uastc_quality 1 --uastc_rdo_l 1.2 --zcmp 19 --layers $(ls $T/base_c_*.png | wc -l) $O/$n.ktx2 $T/base_c_*.png ;;
  base_n|tex_n) $K --t2 --genmipmap --assign_oetf linear --encode uastc --uastc_quality 1 --uastc_rdo_l .9 --zcmp 19 --layers $(ls $T/${n}_*.png | wc -l) $O/$n.ktx2 $T/${n}_*.png ;;
  tex_c|lab) $K --t2 --genmipmap --assign_oetf srgb --encode uastc --uastc_quality 1 --uastc_rdo_l 1.2 --zcmp 19 --layers $(ls $T/${n}_*.png | wc -l) $O/$n.ktx2 $T/${n}_*.png ;;
  det*) u linear .7 $O/$n.ktx2 $T/$n.png ;;
  gprops) u srgb 1.6 $O/$n.ktx2 $T/$n.png ;;
esac; ls -la $O/$n.ktx2 | awk '{print $5/1e6, $9}'; done
