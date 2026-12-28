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
grab wolf $A/wolf_night_closeup_eyes.mp4 6 7 &
grab bigfish $A/big_fish_underwater_gravel_a.mp4 0 10 &
wait
grab cranes $A/cranes_marsh_close.mp4 0 12 &
grab pelicans $A/pelicans_still_water_reflection.mp4 0 9 &
wait
grab lake_dawn $L/water/sunrise_still_lake.mp4 0 7 &
wait
grab emberlog $L/fire/dying_log_embers.mp4 0 11 &
wait
grab rain $L/rain/raindrops_on_wet_ground_slowmo.mp4 0 9 &
grab river $L/water/river_pebbles_clouds_timelapse.mp4 8 22 &
grab sea2 $L/sea/waves_draw_back_sand_slowmo.mp4 0 8.7 &
grab sea $L/sea/grey_tide_over_sand_overcast.mp4 0 4.4 1 "setpts=2.5*PTS" &
grab misty $L/water/misty_pool_golden.mp4 0 4.5 &
grab lava $L/impact/lava_spatter_night.mp4 2 8 &
wait
if [ -z "$WANT" ] || [[ " $WANT " == *" stars2dawn "* ]]; then n=$W/stars2dawn; [ -f $n/fps ] || { mkdir -p $n; ffmpeg -v error -y -ss 5 -t 21 -i $L/sky/dusk_to_stars_horizon.mp4 -vf fps=9.6 -q:v 3 $n/t%04d.jpg; k=$(ls $n/t*.jpg | wc -l); for f in $n/t*.jpg; do mv $f $n/$(printf %05d $k).jpg; k=$((k-1)); done; echo 24 > $n/fps; echo "stars2dawn $(ls $n | wc -l)"; }; fi      # an evening, run backwards: that is what a morning looks like
