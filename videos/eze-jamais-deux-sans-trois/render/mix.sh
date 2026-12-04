#!/usr/bin/env bash
# Mix voice beats (+ optional music bed) onto out/silent.mp4 -> out/eze-jamais-deux-sans-trois.mp4
# Usage: ./mix.sh [path/to/music.mp3]
set -euo pipefail
cd "$(dirname "$0")"
A=../audio; MUSIC="${1:-}"
STARTS=(0.3 5.4 22.7 49.4 60.5 74.4)   # keep in sync with timeline.js beats
inputs=(); chain=""; labels=""
for i in 0 1 2 3 4 5; do
  inputs+=(-i "$A/B$((i+1)).mp3"); ms=$(python3 -c "print(int(${STARTS[$i]}*1000))")
  chain+="[$((i+1)):a]aresample=48000,adelay=${ms}|${ms},apad[v$i];"; labels+="[v$i]"
done
chain+="${labels}amix=inputs=6:normalize=0:duration=longest,atrim=0:96,asplit=2[vo][key];"
if [[ -n "$MUSIC" ]]; then
  inputs+=(-i "$MUSIC")
  chain+="[7:a]aresample=48000,atrim=0:96,volume=-23dB,afade=t=in:d=0.4,afade=t=out:st=94.6:d=1.4[mus];"
  chain+="[mus][key]sidechaincompress=threshold=0.03:ratio=6:attack=15:release=350[duck];"
  chain+="[vo][duck]amix=inputs=2:normalize=0,loudnorm=I=-14:TP=-1:LRA=11[out]"
else
  chain+="[key]anullsink;[vo]loudnorm=I=-14:TP=-1:LRA=11[out]"
fi
ffmpeg -y -v error -i out/silent.mp4 "${inputs[@]}" -filter_complex "$chain" -map 0:v -map "[out]" \
  -c:v copy -c:a aac -b:a 192k -ar 48000 -shortest out/eze-jamais-deux-sans-trois.mp4
echo done
# second pass: measured loudnorm to hit -14 LUFS / -1 dBTP accurately
J=$(ffmpeg -v info -i out/eze-jamais-deux-sans-trois.mp4 -af loudnorm=I=-14:TP=-1:LRA=11:print_format=json -f null - 2>&1 | sed -n '/^{/,/^}/p')
get(){ echo "$J" | python3 -c "import json,sys;print(json.load(sys.stdin)['$1'])"; }
ffmpeg -y -v error -i out/eze-jamais-deux-sans-trois.mp4 -af "loudnorm=I=-14:TP=-1:LRA=11:measured_I=$(get input_i):measured_TP=$(get input_tp):measured_LRA=$(get input_lra):measured_thresh=$(get input_thresh):offset=$(get target_offset):linear=true" \
  -c:v copy -c:a aac -b:a 192k -ar 48000 out/tmp.mp4 && mv out/tmp.mp4 out/eze-jamais-deux-sans-trois.mp4
echo "loudness pass done"
