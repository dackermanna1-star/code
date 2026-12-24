#!/bin/bash
# PNG -> KTX2 for the works. usage: encode_tex.sh TOKTX TEX DEC ASSETS [names...]
K=$1; T=$2; D=$3; O=$4; shift 4; mkdir -p $O
for n in ${*:-ssc ssn smc smn sdc sctl ssky}; do case $n in
  ssc) $K --t2 --threads ${TH:-4} --genmipmap --assign_oetf srgb --encode etc1s --clevel 1 --qlevel 235 --layers $(ls $T/sc_*.png | wc -l) $O/_$n.ktx2 $T/sc_*.png ;;
  smc) $K --t2 --threads ${TH:-4} --genmipmap --assign_oetf srgb --encode etc1s --clevel 1 --qlevel 235 --layers $(ls $T/mc_*.png | wc -l) $O/_$n.ktx2 $T/mc_*.png ;;
  ssn) $K --t2 --threads ${TH:-4} --genmipmap --assign_oetf linear --encode uastc --uastc_quality 1 --uastc_rdo_l 2.5 --uastc_rdo_d 1024 --zcmp 19 --layers $(ls $T/sn_*.png | wc -l) $O/_$n.ktx2 $T/sn_*.png ;;
  smn) $K --t2 --threads ${TH:-4} --genmipmap --assign_oetf linear --encode uastc --uastc_quality 1 --uastc_rdo_l 2.5 --uastc_rdo_d 1024 --zcmp 19 --layers $(ls $T/mn_*.png | wc -l) $O/_$n.ktx2 $T/mn_*.png ;;
  sdc) $K --t2 --threads ${TH:-4} --genmipmap --assign_oetf srgb --encode etc1s --clevel 1 --qlevel 235 --layers $(ls $D/dec_c_*.png | wc -l) $O/_$n.ktx2 $D/dec_c_*.png ;;
  sctl) $K --t2 --threads ${TH:-4} --genmipmap --assign_oetf linear --encode uastc --uastc_quality 1 --uastc_rdo_l 2 --uastc_rdo_d 1024 --zcmp 19 $O/_$n.ktx2 $T/ctl.png ;;
  ssky) $K --t2 --threads ${TH:-4} --assign_oetf linear --encode uastc --uastc_quality 1 --uastc_rdo_l .8 --zcmp 19 $O/_$n.ktx2 $T/sky.png ;;
esac; mv $O/_$n.ktx2 $O/$n.ktx2; ls -la $O/_$n.ktx2 | awk '{print $5/1e6, $9}'; done
