#!/bin/bash
# Turns the chosen pieces of real footage into numbered frames.  clips.sh DAWN [NAME...]
D=$1; shift; W=$D/w/clips; A=$D/a/animals/clips; L=$D/a/land
grab() { # name source start seconds [slow-down] [filter]
  local n=$1 s=$2 a=$3 t=$4 k=${5:-1} f=${6:-null}; [ -n "$WANT" ] && [[ " $WANT " != *" $n "* ]] && return; [ -f $W/$n/fps ] && return; [ -f $s ] || { echo "no $s"; return; }
  mkdir -p $W/$n; local v="$f,scale=1920:1080:force_original_aspect_ratio=increase:flags=lanczos,crop=1920:1080"; [ $k = 1 ] && v="$v,fps=24" || v="$v,setpts=$k*PTS,minterpolate=fps=24:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1"
  nice -n 5 ffmpeg -v error -y -threads 1 -ss $a -t $t -i $s -an -vf "$v" -q:v 3 $W/$n/%05d.jpg && echo 24 > $W/$n/fps && echo "$n $(ls $W/$n | wc -l)"; }
WANT="$*"
grab elephants_wide $A/elephants_drinking_river.mp4 0 13.6 &
grab elephant_close $A/elephants_herd_close.mp4 0 9.8 &
wait
grab hippo $A/hippo_two_eyes_ears_water.mp4 1 9 &
grab vulture $A/vulture_soaring_b.mp4 0 14 &
wait
grab redsun $L/sky/red_sun_setting.mp4 0 12 &
grab fire_close $L/fire/twigs_catching_fire_4k.mp4 0 18 &
wait
grab flames $L/fire/campfire_flames_close.mp4 0 13 &
grab sparks $L/fire/sparks_black_sky.mp4 0 11 &
wait
grab hyena $A/jackal_night_eyeshine_walking.mp4 0 13 1 &
wait
