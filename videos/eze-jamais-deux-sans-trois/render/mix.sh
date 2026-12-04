#!/usr/bin/env bash
# Mix voice beats (+ optional music bed) onto out/silent.mp4 -> out/eze-jamais-deux-sans-trois.mp4
# Usage: ./sfx.sh && ./mix.sh "$PWD/../audio/music-bed.wav"   (sfx from out/cues.json, written by render.mjs)
set -euo pipefail
cd "$(dirname "$0")"
A=../audio; [[ -f $A/clean/B1.wav ]] || $A/clean.sh; MUSIC="${1:-}"
STARTS=(0.3 5.4 22.7 49.4 60.5 74.4)   # keep in sync with timeline.js beats
inputs=(); chain=""; labels=""
for i in 0 1 2 3 4 5; do
  inputs+=(-i "$A/clean/B$((i+1)).wav"); ms=$(python3 -c "print(int(${STARTS[$i]}*1000))")
  chain+="[$((i+1)):a]aresample=48000,adelay=${ms}|${ms},apad[v$i];"; labels+="[v$i]"
done
chain+="${labels}amix=inputs=6:normalize=0:duration=longest,atrim=0:96,asplit=2[vo][key];"
if [[ -n "$MUSIC" ]]; then
  inputs+=(-i "$MUSIC")
  chain+="[7:a]aresample=48000,atrim=0:96,volume=-23dB,volume='if(between(t,0.9,4.55)+between(t,31.4,33.4)+between(t,34.4,36.4)+between(t,39.9,41.35)+between(t,45.75,47.9)+between(t,84.2,86.8),0.5,1)':eval=frame,afade=t=in:d=0.4,afade=t=out:st=94.6:d=1.4[mus];"
  chain+="[mus][key]sidechaincompress=threshold=0.03:ratio=6:attack=15:release=350[duck];"
  inputs+=(-i out/sfx.wav)
  chain+="[8:a]aresample=48000,volume=-6dB[fx];"
  chain+="[vo][duck][fx]amix=inputs=3:normalize=0,alimiter=limit=0.5:attack=2:release=60:level=false,loudnorm=I=-14:TP=-1:LRA=11[out]"
else
  chain+="[key]anullsink;[vo]loudnorm=I=-14:TP=-1:LRA=11[out]"
fi
ffmpeg -y -v error -i out/silent.mp4 "${inputs[@]}" -filter_complex "$chain" -map 0:v -map "[out]" \
  -c:v copy -c:a aac -b:a 192k -ar 48000 -shortest out/eze-jamais-deux-sans-trois.mp4
echo done
# second pass: measured loudnorm to hit -14 LUFS / -1 dBTP accurately
J=$(ffmpeg -v info -i out/eze-jamais-deux-sans-trois.mp4 -af loudnorm=I=-14:TP=-1:LRA=11:print_format=json -f null - 2>&1 | sed -n '/^{/,/^}/p')
get(){ echo "$J" | python3 -c "import json,sys;print(json.load(sys.stdin)['$1'])"; }
ffmpeg -y -v error -i out/eze-jamais-deux-sans-trois.mp4 -af "loudnorm=I=-14:TP=-1:LRA=11:measured_I=$(get input_i):measured_TP=$(get input_tp):measured_LRA=$(get input_lra):measured_thresh=$(get input_thresh):offset=$(get target_offset):linear=true,alimiter=limit=0.79:attack=1:release=50:level=false" \
  -c:v copy -c:a aac -b:a 192k -ar 48000 out/tmp.mp4 && mv out/tmp.mp4 out/eze-jamais-deux-sans-trois.mp4
echo "loudness pass done"
