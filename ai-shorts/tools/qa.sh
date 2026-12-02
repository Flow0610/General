#!/usr/bin/env bash
# 완성 영상 점검: 길이/규격/라우드니스 출력 + 각 편에서 프레임 6장을 뽑아 contact sheet 생성
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p build/qa
for f in out/ai101_ep*.mp4; do
  b=$(basename "$f" .mp4)
  d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f")
  lufs=$(ffmpeg -hide_banner -i "$f" -af ebur128 -f null - 2>&1 | grep -E "^\s+I:" | tail -1 | awk '{print $2}')
  printf "%s  %6.1fs  %s LUFS  %s\n" "$b" "$d" "$lufs" "$(du -h "$f" | cut -f1)"
  for i in 1 2 3 4 5 6; do
    t=$(python3 -c "print(round($d*($i-0.5)/6,2))")
    ffmpeg -hide_banner -loglevel error -y -ss "$t" -i "$f" -frames:v 1 -vf scale=270:480 "build/qa/${b}_$i.png"
  done
  ffmpeg -hide_banner -loglevel error -y -i "build/qa/${b}_%d.png" -vf "tile=6x1:padding=6:color=white" -frames:v 1 "build/qa/${b}_sheet.png"
done
