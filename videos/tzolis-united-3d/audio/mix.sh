#!/usr/bin/env bash
# Voice (cleaned) + foley + a very light music bed onto the silent picture -> out/tzolis-united-3d.mp4 at -14 LUFS.
# Usage: audio/mix.sh [picture.mp4]   (beat starts come from src/films/main/data/voice.json)
set -euo pipefail; cd "$(dirname "$0")/.."
PIC="${1:-out/main.mp4}"; OUT=out/tzolis-united-3d.mp4; LEN=52.5
[[ -f audio/clean/B1.wav ]] || audio/clean.sh
[[ -f audio/sfx-mix.wav ]] || audio/sfx.sh
mapfile -t STARTS < <(python3 -c "import json;[print(b['start']) for b in json.load(open('src/films/main/data/voice.json'))['beats']]")
inputs=(); chain=""; labels=""
for i in "${!STARTS[@]}"; do
  inputs+=(-i "audio/clean/B$((i+1)).wav"); ms=$(python3 -c "print(int(${STARTS[$i]}*1000))")
  chain+="[$((i+1)):a]aresample=48000,aformat=channel_layouts=stereo,adelay=${ms}|${ms},apad[v$i];"; labels+="[v$i]"
done
n=${#STARTS[@]}
chain+="${labels}amix=inputs=$n:normalize=0:duration=longest,atrim=0:$LEN,asplit=2[vo][key];"
inputs+=(-i audio/music-precision-drive.m4a); m=$((n+1))
# the bed sits very low, lifts a little under the end card, and is ducked by the voice
chain+="[$m:a]aresample=48000,atrim=0:$LEN,volume=-27dB,volume='1+1.6*between(t,48.2,60)':eval=frame,afade=t=in:d=1.2,afade=t=out:st=51.0:d=1.5[mus];"
chain+="[mus][key]sidechaincompress=threshold=0.03:ratio=5:attack=20:release=400[duck];"
inputs+=(-i audio/sfx-mix.wav); s=$((n+2))
chain+="[$s:a]aresample=48000,atrim=0:$LEN,afade=t=out:st=47.6:d=1.4,volume=-3dB[fx];"
chain+="[vo][duck][fx]amix=inputs=3:normalize=0,alimiter=limit=0.6:attack=2:release=60:level=false[out]"
ffmpeg -y -v error -i "$PIC" "${inputs[@]}" -filter_complex "$chain" -map 0:v -map "[out]" -c:v copy -c:a aac -b:a 192k -ar 48000 -t $LEN out/tmp-mix.mp4
# measured loudnorm pass: -14 LUFS, -1 dBTP
J=$(ffmpeg -v info -i out/tmp-mix.mp4 -af loudnorm=I=-14:TP=-1:LRA=11:print_format=json -f null - 2>&1 | sed -n '/^{/,/^}/p')
get(){ echo "$J" | python3 -c "import json,sys;print(json.load(sys.stdin)['$1'])"; }
ffmpeg -y -v error -i out/tmp-mix.mp4 -af "loudnorm=I=-14:TP=-1:LRA=11:measured_I=$(get input_i):measured_TP=$(get input_tp):measured_LRA=$(get input_lra):measured_thresh=$(get input_thresh):offset=$(get target_offset):linear=true,alimiter=limit=0.85:attack=1:release=50:level=false" \
  -c:v copy -c:a aac -b:a 192k -ar 48000 "$OUT" && rm out/tmp-mix.mp4
ffmpeg -v info -i "$OUT" -af ebur128=peak=true -f null - 2>&1 | grep -E "I:|Peak:" | tail -2
echo "mixed: $OUT"
