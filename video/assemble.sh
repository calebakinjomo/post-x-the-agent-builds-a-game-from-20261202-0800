#!/bin/sh
# Assemble the entry video (37.3 s, vertical 1080x1920, H.264/AAC) from the
# recorded segments. Run from the repo root.
#
#   shot1.webm  - the prompt, typed out (headless Chromium, see capture.mjs)
#   shot2.webm  - the agent working (terminal animation, see capture.mjs)
#   shot3.webm  - real STARFALL DODGE gameplay, scripted driver (540x960)
#   endcard-9x16.webm - make.fun 9:16 referral card, fetched from the press
#     pack manifest (https://make.fun/press/manifest.json), used as-is.
#   lastframe.png      - last gameplay frame, held + blurred under the card
#   endcard-rest.png   - last frame of the card, held after it finishes
#
# The referral code is typed into the card's field in JetBrains Mono Bold
# 62px #191419 at the manifest's code box (x210 y1232), once the card rests.
set -e
cd "$(dirname "$0")/.."

ffmpeg -v error -y \
  -i video/shot1.webm \
  -i video/shot2.webm \
  -i video/shot3.webm \
  -i video/endcard-9x16.webm \
  -loop 1 -t 5 -i video/lastframe.png \
  -i video/endcard-rest.png \
  -f lavfi -t 37.3 -i anullsrc=r=48000:cl=stereo \
  -filter_complex "\
[0:v]trim=0:4.5,setpts=PTS-STARTPTS,fps=30,scale=1080:1920,format=yuv420p[s1]; \
[1:v]trim=0:10,setpts=PTS-STARTPTS,fps=30,scale=1080:1920,format=yuv420p[s2]; \
[2:v]scale=1080:1920:flags=lanczos,fps=30,format=yuv420p[s3]; \
[4:v]scale=1080:1920:flags=lanczos,gblur=sigma=28,eq=saturation=0.55,fps=30,format=yuv420p[base]; \
[base][3:v]overlay=0:0:eof_action=pass[ov1]; \
[ov1][5:v]overlay=0:0:enable='gte(t,2.5)'[ov2]; \
[ov2]drawbox=x=208:y=1230:w=9:h=82:color=white:enable='gte(t,1.5)':t=fill,drawtext=fontfile=video/JetBrainsMono-Bold.ttf:text='hdavhdvz':fontsize=62:fontcolor=0x191419:x=210:y=1236:enable='gte(t,1.5)'[s4]; \
[s1][s2][s3][s4]concat=n=4:v=1:a=0,format=yuv420p[v]" \
  -map "[v]" -map 6:a -c:v libx264 -crf 20 -preset medium -r 30 \
  -c:a aac -b:a 96k -shortest -movflags +faststart \
  starfall-dodge-one-prompt.mp4

ffprobe -v error -show_entries format=duration,size \
  -show_entries stream=codec_name,width,height -of default=nw=1 \
  starfall-dodge-one-prompt.mp4
