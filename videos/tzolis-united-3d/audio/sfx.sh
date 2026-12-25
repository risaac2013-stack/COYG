#!/usr/bin/env bash
# Foley, synthesised (no samples). The Eze set (whoosh, freeze, pop, stamp) is reused as is; new here: ball
# contacts, the net, the stadium, a tape rewind and the fuse sizzle. Then sfx-mix.wav placed from cues.json.
set -euo pipefail; cd "$(dirname "$0")"
F="ffmpeg -y -v error"; D=56
# ball contacts: a leather thump (low sine, fast decay) with a short click on top
$F -f lavfi -i "sine=f=95:d=0.25" -f lavfi -i "anoisesrc=c=pink:d=0.04:a=0.9" -filter_complex "[0]afade=t=out:d=0.22:curve=exp,volume=1.5[a];[1]bandpass=f=1800:w=1500,afade=t=out:d=0.04[b];[a][b]amix=inputs=2:normalize=0,volume=0.6" -ar 48000 sfx/kick.wav
$F -f lavfi -i "sine=f=120:d=0.16" -f lavfi -i "anoisesrc=c=pink:d=0.03:a=0.7" -filter_complex "[0]afade=t=out:d=0.14:curve=exp[a];[1]bandpass=f=1400:w=1200,afade=t=out:d=0.03[b];[a][b]amix=inputs=2:normalize=0,volume=0.4" -ar 48000 sfx/touch.wav
$F -f lavfi -i "sine=f=70:d=0.4" -f lavfi -i "anoisesrc=c=pink:d=0.06:a=1" -filter_complex "[0]afade=t=out:d=0.36:curve=exp,volume=1.9[a];[1]bandpass=f=2200:w=1800,afade=t=out:d=0.06,volume=1.2[b];[a][b]amix=inputs=2:normalize=0,volume=0.75" -ar 48000 sfx/strike.wav
$F -f lavfi -i "sine=f=150:d=0.2" -f lavfi -i "anoisesrc=c=pink:d=0.05:a=0.8" -filter_complex "[0]afade=t=out:d=0.18:curve=exp[a];[1]bandpass=f=900:w=700,afade=t=out:d=0.05[b];[a][b]amix=inputs=2:normalize=0,volume=0.5" -ar 48000 sfx/header.wav
# the net: a soft rope swish
$F -f lavfi -i "anoisesrc=c=white:d=0.7:a=0.6" -af "bandpass=f=3200:w=2600,afade=t=in:d=0.02,afade=t=out:st=0.08:d=0.6:curve=exp,volume=0.55" -ar 48000 sfx/net.wav
# the stadium: a low murmur that breathes, and a roar that swells on the goal
$F -f lavfi -i "anoisesrc=c=brown:d=$D:a=0.5:s=7" -f lavfi -i "anoisesrc=c=pink:d=$D:a=0.3:s=11" -filter_complex "[0]lowpass=f=700,highpass=f=90[a];[1]bandpass=f=1100:w=900,volume='0.5+0.3*sin(2*PI*t*0.13)+0.2*sin(2*PI*t*0.41)':eval=frame[b];[a][b]amix=inputs=2:normalize=0,volume=0.5" -ar 48000 -ac 2 sfx/crowd.wav
$F -f lavfi -i "anoisesrc=c=pink:d=4.5:a=0.8:s=3" -f lavfi -i "anoisesrc=c=brown:d=4.5:a=0.7:s=5" -filter_complex "[0]bandpass=f=1300:w=1400[a];[1]lowpass=f=600[b];[a][b]amix=inputs=2:normalize=0,afade=t=in:d=0.35:curve=exp,afade=t=out:st=1.6:d=2.9,volume=0.9" -ar 48000 -ac 2 sfx/roar.wav
# a tape rewind: a falling whistle over chattering noise
$F -f lavfi -i "aevalsrc='0.25*sin(2*PI*(900*t-160*t*t))':d=1.9" -f lavfi -i "anoisesrc=c=white:d=1.9:a=0.4" -filter_complex "[1]bandpass=f=2500:w=2000,volume='0.6+0.4*sin(2*PI*t*22)':eval=frame[n];[0][n]amix=inputs=2:normalize=0,afade=t=in:d=0.15,afade=t=out:st=1.5:d=0.4,volume=0.45" -ar 48000 sfx/rewind.wav
# the fuse: a fizz with crackles
$F -f lavfi -i "anoisesrc=c=white:d=4.2:a=0.5" -f lavfi -i "anoisesrc=c=velvet:d=4.2:a=1:density=0.004" -filter_complex "[0]highpass=f=3500,lowpass=f=9000,volume='0.45+0.15*sin(2*PI*t*7)':eval=frame[f];[1]highpass=f=1500,volume=0.6[c];[f][c]amix=inputs=2:normalize=0,afade=t=in:d=0.25,afade=t=out:st=3.7:d=0.5,volume=0.32" -ar 48000 sfx/fuse.wav
# token pops at five pitches
for n in 1 2 3 4 5; do f=$(python3 -c "print([660,740,830,880,990][$n-1])"); $F -f lavfi -i "sine=f=$f:d=0.09" -af "afade=t=in:d=0.004,afade=t=out:d=0.085:curve=exp,volume=0.22" -ar 48000 sfx/pop$n.wav; done
python3 - <<'PY'
import json, subprocess
cues = json.load(open('cues.json'))['cues']
ins, ch = [], ''
for i, c in enumerate(cues):
    ins += ['-i', f"sfx/{c['s']}.wav"]; ms = max(0, int(c['t'] * 1000))
    ch += f"[{i}]aresample=48000,aformat=channel_layouts=stereo,volume={c.get('db', 0)}dB,adelay={ms}|{ms},apad=whole_dur=56[s{i}];"
ch += ''.join(f'[s{i}]' for i in range(len(cues))) + f'amix=inputs={len(cues)}:normalize=0,atrim=0:56[o]'
subprocess.run(['ffmpeg', '-y', '-v', 'error', *ins, '-filter_complex', ch, '-map', '[o]', '-ac', '2', '-ar', '48000', 'sfx-mix.wav'], check=True)
print(len(cues), 'cues')
PY
