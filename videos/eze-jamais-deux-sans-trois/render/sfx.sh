#!/usr/bin/env bash
# Synthesised foley (no samples): builds sfx/*.wav, then out/sfx.wav placed on out/cues.json.
set -euo pipefail
cd "$(dirname "$0")"
F="ffmpeg -y -v error"
$F -f lavfi -i "anoisesrc=c=pink:d=0.42:a=0.8" -af "highpass=f=500,lowpass=f=6000,afade=t=in:d=0.2:curve=exp,afade=t=out:st=0.2:d=0.22,volume=0.5" -ar 48000 sfx/whoosh.wav
$F -f lavfi -i "anoisesrc=c=white:d=0.05:a=0.9" -f lavfi -i "sine=f=58:d=0.3" -filter_complex "[0]highpass=f=2500,afade=t=out:d=0.05[c];[1]afade=t=out:d=0.3:curve=exp,volume=1.6[k];[c][k]amix=inputs=2:normalize=0,volume=0.55" -ar 48000 sfx/freeze.wav
$F -f lavfi -i "sine=f=880:d=0.09" -af "afade=t=in:d=0.004,afade=t=out:d=0.085:curve=exp,volume=0.3" -ar 48000 sfx/pop.wav
$F -f lavfi -i "sine=f=523.25:d=1.2" -f lavfi -i "sine=f=659.25:d=1.2" -f lavfi -i "sine=f=783.99:d=1.2" -f lavfi -i "sine=f=1046.5:d=1.2" -filter_complex "[0][1][2][3]amix=inputs=4:normalize=0,afade=t=in:d=0.01,afade=t=out:d=1.2:curve=exp,volume=0.22" -ar 48000 sfx/goal.wav
$F -f lavfi -i "sine=f=70:d=0.35" -f lavfi -i "anoisesrc=c=brown:d=0.12:a=0.6" -filter_complex "[0]afade=t=out:d=0.35:curve=exp,volume=1.4[a];[1]afade=t=out:d=0.12[b];[a][b]amix=inputs=2:normalize=0,volume=0.5" -ar 48000 sfx/stamp.wav
python3 - <<'PY'
import json, subprocess
cues = json.load(open('out/cues.json'))['cues']
cues = [c for c in cues if c['type'] != 'unfreeze']
ins, ch = [], ''
for i, c in enumerate(cues):
    ins += ['-i', f"sfx/{c['type']}.wav"]; ms = max(0, int(c['t'] * 1000)); ch += f'[{i}]adelay={ms}|{ms},apad=whole_dur=96[s{i}];'
ch += ''.join(f'[s{i}]' for i in range(len(cues))) + f'amix=inputs={len(cues)}:normalize=0,atrim=0:96[o]'
subprocess.run(['ffmpeg', '-y', '-v', 'error', *ins, '-filter_complex', ch, '-map', '[o]', '-ac', '2', '-ar', '48000', 'out/sfx.wav'], check=True)
print(len(cues), 'cues')
PY
