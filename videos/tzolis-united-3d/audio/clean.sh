#!/usr/bin/env bash
# Voice clean-up (same chain as the Eze capsule): WPE dereverb -> high-pass -> cut boxy 280 Hz -> presence
# -> air -> soft gate on phrase tails -> compression -> de-ess. In: public/voice/B*.mp3  Out: audio/clean/B*.wav
set -euo pipefail; cd "$(dirname "$0")"; mkdir -p clean
CH="highpass=f=85:p=2,equalizer=f=280:t=q:w=1.1:g=-3,equalizer=f=3400:t=q:w=1.2:g=2.5,highshelf=f=9000:g=1.5,agate=threshold=0.012:ratio=2.5:range=0.1:attack=3:release=80:knee=4,acompressor=threshold=0.08:ratio=3:attack=6:release=90:makeup=1.6,deesser=i=0.35"
for i in 1 2 3 4 5 6 7; do
  ffmpeg -v error -y -i ../public/voice/B$i.mp3 -ar 48000 -ac 1 clean/B$i.raw.wav
  python3 - clean/B$i.raw.wav clean/B$i.wpe.wav <<'PY'
import sys, numpy as np, soundfile as sf
from nara_wpe.wpe import wpe
from nara_wpe.utils import stft, istft
x, sr = sf.read(sys.argv[1]); X = stft(x[None], size=512, shift=128).transpose(2, 0, 1)
y = istft(wpe(X, taps=12, delay=3, iterations=5).transpose(1, 2, 0), size=512, shift=128)[0][:len(x)]
sf.write(sys.argv[2], y.astype(np.float32), sr)
PY
  ffmpeg -v error -y -i clean/B$i.wpe.wav -af "$CH" clean/B$i.wav
  rm clean/B$i.raw.wav clean/B$i.wpe.wav
done
echo clean
