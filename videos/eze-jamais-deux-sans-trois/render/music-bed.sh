#!/usr/bin/env bash
# Extends "Precision Drive" (120 BPM, 2 s bars) by repeating bars 32–48 s (one 8-bar phrase),
# so its natural fade lands on the end card. Output: audio/music-bed.wav
set -euo pipefail; cd "$(dirname "$0")/../audio"
ffmpeg -y -v error -i music-precision-drive.m4a -filter_complex \
 "[0:a]atrim=0:48.05,asetpts=PTS-STARTPTS[a];[0:a]atrim=32.0,asetpts=PTS-STARTPTS[b];[a][b]acrossfade=d=0.05:c1=tri:c2=tri" \
 -ar 48000 music-bed.wav
