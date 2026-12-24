# tex.sh TOKTX OUT : skin (colour + gloss), hair, detail
K=$1; O=$2; cd "$(dirname "$0")/.."
u() { local n=$1 l=$2; shift 2; $K --t2 --genmipmap --assign_oetf $n --encode uastc --uastc_quality 1 --uastc_rdo_l $l --uastc_rdo_d 8192 --zcmp 19 "$@"; }
u srgb 1.0 $O/her_skin.ktx2 her_skin.png & u linear 1.4 $O/her_hair.ktx2 tex_hair.png & u linear .9 --layers 4 $O/her_det.ktx2 her_det_0.png her_det_1.png her_det_2.png her_det_3.png & wait; ls -la $O/her_*.ktx2 | awk '{print $5/1e6, $9}'
