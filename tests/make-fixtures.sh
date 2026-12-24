#!/bin/bash
# Makes the test audio with ffmpeg (nothing copyrighted is kept in the repo).
set -e
mkdir -p "$(dirname "$0")/www" # not kept in git (a fresh checkout, GitHub)
cd "$(dirname "$0")/www"
inv="pan=stereo|c0=c0|c1=-1*c0"   # "invert stereo", like the Life of Buddha files
# The Vorbis encoder: libvorbis where this ffmpeg has it (GitHub's does), else
# ffmpeg's own, which wants two channels (Homebrew's ffmpeg on a Mac, 24 Dec
# 2026: without this the script stopped at its first Vorbis file and every
# fixture after it was missing).
if ffmpeg -hide_banner -encoders 2>/dev/null | grep -q libvorbis; then vorbis="-c:a libvorbis"; else vorbis="-ac 2 -c:a vorbis -strict -2"; fi
ffmpeg -loglevel error -y -f lavfi -i "sine=f=220:d=600,volume='0.2+0.15*sin(2*PI*t/120)':eval=frame" -af "$inv" -c:a libmp3lame -b:a 96k ten.mp3
ffmpeg -loglevel error -y -f lavfi -i "sine=f=220:d=7200,volume='0.2+0.15*sin(2*PI*t/600)':eval=frame" -af "$inv" -c:a libmp3lame -b:a 96k long2h.mp3
for spec in s16:pcm_s16le s24:pcm_s24le f32:pcm_f32le u8:pcm_u8; do ffmpeg -loglevel error -y -i ten.mp3 -c:a ${spec#*:} w_${spec%%:*}.wav; done
ffmpeg -loglevel error -y -i ten.mp3 -ac 1 -ar 48000 -c:a pcm_s16le w_mono48.wav
# (A volume that changes, as above: a steady tone has a truly flat waveform, which the test would take for a stand-in.)
ffmpeg -loglevel error -y -f lavfi -i "sine=f=220:d=3600,volume='0.2+0.15*sin(2*PI*t/600)':eval=frame" -af "$inv" -ar 44100 -c:a pcm_s16le w_big.wav
# A small library to import: one folder of music with two playlists.
mkdir -p "ovt/M/Art/Alb"
ffmpeg -loglevel error -y -f lavfi -i "sine=f=330:d=225" -c:a libmp3lame -b:a 128k -metadata title="Liberating Prayer" -metadata album="Liberating Prayer" -metadata artist="New Kadampa Tradition" -metadata track=1 "ovt/M/Art/Alb/01 lp.mp3"
ffmpeg -loglevel error -y -f lavfi -i "sine=f=440:d=20" -c:a libmp3lame -b:a 192k "ovt/M/Art/Alb/02 loud.mp3"
printf '#EXTM3U\nArt/Alb/01 lp.mp3\n' > ovt/M/One.m3u8
printf '#EXTM3U\nArt/Alb/02 loud.mp3\nArt/Alb/01 lp.mp3\n' > ovt/M/Two.m3u8
# Formats a browser can't play, and a playlist file posing as audio (conv.js).
mkdir -p conv
ffmpeg -loglevel error -y -f lavfi -i "sine=frequency=440:duration=3" -ac 2 conv/ok.mp3
ffmpeg -loglevel error -y -f lavfi -i "sine=frequency=500:duration=3" -ac 2 -c:a wmav2 conv/talk.wma
ffmpeg -loglevel error -y -f lavfi -i "sine=frequency=600:duration=3" -ac 2 -c:a alac conv/lossless.m4a
ffmpeg -loglevel error -y -f lavfi -i "sine=frequency=700:duration=3" -ac 2 -c:a pcm_s16be conv/song.aiff
ffmpeg -loglevel error -y -f lavfi -i "sine=frequency=800:duration=3" -ac 2 -c:a adpcm_ima_qt -f aiff conv/ima.aif
printf '#EXTM3U\n#EXTINF:3,Song\nsong.mp3\n' > conv/notaudio.mp3
ffmpeg -loglevel error -y -f lavfi -i "sine=frequency=300:duration=1500" -ac 2 -c:a wmav2 -b:a 128k conv/longtalk.wma
ffmpeg -loglevel error -y -f lavfi -i "sine=frequency=520:duration=90" -ac 2 -c:a libmp3lame -b:a 128k conv/playme.mp3
ffmpeg -loglevel error -y -f lavfi -i "sine=frequency=330:duration=10" -ac 2 -c:a pcm_s16le conv/tone.wav
ffmpeg -loglevel error -y -f lavfi -i "sine=frequency=350:duration=10" -ac 2 -c:a pcm_s16le conv/tone2.wav
ffmpeg -loglevel error -y -f lavfi -i "testsrc=duration=6:size=320x240:rate=15" -f lavfi -i "sine=frequency=440:duration=6" -c:v mpeg4 -c:a aac -b:a 128k -shortest conv/teaching.mp4
ffmpeg -loglevel error -y -f lavfi -i "testsrc=duration=5:size=320x240:rate=15" -f lavfi -i "sine=frequency=550:duration=5" -c:v mpeg4 $vorbis -shortest conv/clip.mkv
ffmpeg -loglevel error -y -f lavfi -i "testsrc=duration=3:size=160x120:rate=10" -c:v mpeg4 conv/silent.mp4
# Formats added 2.10.007, each converted (moreformats.js): RF64, MLP, TrueHD, a ringtone, GSM.
ffmpeg -loglevel error -y -f lavfi -i "sine=frequency=420:duration=3" -ac 2 -c:a pcm_s16le -rf64 always -f wav conv/more.rf64
ffmpeg -loglevel error -y -f lavfi -i "sine=frequency=430:duration=3" -ac 2 -ar 48000 -c:a mlp -strict -2 conv/more.mlp
ffmpeg -loglevel error -y -f lavfi -i "sine=frequency=440:duration=3" -ac 2 -ar 48000 -c:a truehd -strict -2 conv/more.thd
ffmpeg -loglevel error -y -f lavfi -i "sine=frequency=450:duration=3" -ac 2 -c:a aac -f ipod conv/more.m4r
ffmpeg -loglevel error -y -f lavfi -i "sine=frequency=460:duration=3" -ac 1 -ar 8000 -c:a libgsm conv/more.gsm || echo "this ffmpeg has no GSM encoder: conv/more.gsm is not made, and moreformats.js fails on it here"
# WebM (Opus) named .mp3, like kr37's festival recording (convask.js)
ffmpeg -loglevel error -y -f lavfi -i "sine=frequency=460:duration=4" -ac 2 -c:a libopus -b:a 64k -f webm conv/festival.mp3
# A folder of albums with no playlist files, for "Make a playlist of each folder" (folderpl.js).
# Track numbers deliberately disagree with the file names' order.
rm -rf folderpl && mkdir -p "folderpl/Pujas/Heruka" "folderpl/Pujas/Tara" "folderpl/Pujas/Teachings/Day 1"
fp(){ ffmpeg -loglevel error -y -f lavfi -i "sine=frequency=$3:duration=1" -metadata title="$2" ${4:+-metadata track=$4} -b:a 64k "$1"; }
fp "folderpl/Pujas/Heruka/b-10 Dedication.mp3" Dedication 300 10
fp "folderpl/Pujas/Heruka/z-2 Prayers.mp3" Prayers 310 2
fp "folderpl/Pujas/Heruka/a-untagged.mp3" Untagged 320
fp "folderpl/Pujas/Tara/Tara 10.mp3" T10 330
fp "folderpl/Pujas/Tara/Tara 2.mp3" T2 340
fp "folderpl/Pujas/Teachings/Intro.mp3" Intro 350 1
fp "folderpl/Pujas/Teachings/Day 1/Session.mp3" Session 360 1
# Playlists with audio that isn't there, for the review's playlist choice (plmiss.js):
# Good finds all its tracks, Mostly 2 of 3, Old 1 of 4.
rm -rf plmiss && mkdir -p plmiss/Set/audio plmiss/Set/Playlists
for n in one two three; do ffmpeg -loglevel error -y -f lavfi -i "sine=frequency=500:duration=1" -metadata title=$n -b:a 64k plmiss/Set/audio/$n.mp3; done
printf '#EXTM3U\n../audio/one.mp3\n../audio/two.mp3\n' > plmiss/Set/Playlists/Good.m3u8
printf '#EXTM3U\n../audio/one.mp3\n../audio/three.mp3\n../audio/gone.mp3\n' > plmiss/Set/Playlists/Mostly.m3u8
printf '#EXTM3U\n../audio/three.mp3\n../audio/old1.mp3\n../audio/old2.mp3\n../audio/old3.mp3\n' > plmiss/Set/Playlists/Old.m3u8
# A slower folder to stop part-way, for the stop dialog (stopimport.js): A has 3 tracks, B 22.
rm -rf stopimp && mkdir -p stopimp/Set/A stopimp/Set/B
for i in 1 2 3; do ffmpeg -loglevel error -y -f lavfi -i "sine=frequency=$((300+i*10)):duration=120" -b:a 128k "stopimp/Set/A/a$i.mp3"; done
for i in $(seq 1 22); do ffmpeg -loglevel error -y -f lavfi -i "sine=frequency=$((400+i*10)):duration=120" -b:a 128k "stopimp/Set/B/b$i.mp3"; done
# The converter, where the test copy looks for it (conv3.js).
../../scripts/get_ffmpeg.sh > /dev/null && mkdir -p ffmpeg && cp ../../ffmpeg/ffmpeg-core.js ../../ffmpeg/ffmpeg-core.wasm ../../ffmpeg/VERSION ffmpeg/
echo "Test audio made in tests/www"
# Long-ish AAC in .m4a, for reading a piece at a time (m4apieces.js): a
# Zoom-like mono 32 kHz recording with its table at the end, and a stereo
# one with its table at the front.
mkdir -p m4a
ffmpeg -loglevel error -y -f lavfi -i "sine=f=200:d=480,volume='0.05+0.3*abs(sin(2*PI*t/97))':eval=frame" -ac 1 -ar 32000 -c:a aac -b:a 48k m4a/zoom.m4a
ffmpeg -loglevel error -y -f lavfi -i "sine=f=300:d=420,volume='0.1+0.25*abs(sin(2*PI*t/61))':eval=frame" -ac 2 -ar 44100 -c:a aac -b:a 96k -movflags +faststart m4a/fast.m4a
# Other formats read a piece at a time (morepieces.js): FLAC, Ogg Vorbis,
# Opus, WebM (Opus), Matroska (Vorbis) and plain ADTS AAC, 7 minutes each.
mkdir -p longfmt
src="sine=f=250:d=420,volume='0.08+0.3*abs(sin(2*PI*t/53))':eval=frame"
ffmpeg -loglevel error -y -f lavfi -i "$src" -ac 2 -ar 44100 -c:a flac longfmt/x.flac
ffmpeg -loglevel error -y -f lavfi -i "$src" -ac 2 -ar 44100 $vorbis -q:a 2 longfmt/x.ogg
ffmpeg -loglevel error -y -f lavfi -i "$src" -ac 2 -c:a libopus -b:a 64k longfmt/x.opus
ffmpeg -loglevel error -y -f lavfi -i "$src" -ac 1 -c:a libopus -b:a 48k longfmt/x.webm
ffmpeg -loglevel error -y -f lavfi -i "$src" -ac 2 -ar 44100 $vorbis -q:a 2 longfmt/x.mka
ffmpeg -loglevel error -y -f lavfi -i "$src" -ac 2 -ar 44100 -c:a aac -b:a 96k -f adts longfmt/x.aac
# The same WebM with its clusters of unknown size, as browsers record them.
python3 - longfmt/x.webm longfmt/open.webm <<'PY'
import sys
b = bytearray(open(sys.argv[1], 'rb').read())
def vint(i, keep):
    f = b[i]; l = 1; m = 0x80
    while not (f & m): l += 1; m >>= 1
    v = f if keep else f & (m - 1)
    for k in range(1, l): v = v * 256 + b[i + k]
    return v, l
p = 0
idv, il = vint(p, True); sz, sl = vint(p + il, False); p += il + sl + sz
idv, il = vint(p, True); sz, sl = vint(p + il, False); p += il + sl
while p < len(b):
    idv, il = vint(p, True); sz, sl = vint(p + il, False)
    if idv == 0x1F43B675:
        b[p + il] = 0xFF >> (sl - 1)
        for k in range(1, sl): b[p + il + k] = 0xFF
    p += il + sl + sz
open(sys.argv[2], 'wb').write(b)
PY
# Formats only the converter reads in pieces (convpieces.js): FLAC in Ogg, MP2.
src2="sine=f=250:d=300,volume='0.08+0.3*abs(sin(2*PI*t/41))':eval=frame"
ffmpeg -loglevel error -y -f lavfi -i "$src2" -ac 2 -ar 44100 -c:a flac longfmt/flac.oga
ffmpeg -loglevel error -y -f lavfi -i "$src2" -ac 2 -ar 44100 -c:a mp2 -b:a 192k longfmt/x.mp2
ffmpeg -loglevel error -y -i longfmt/x.mp2 -c:a pcm_s16le longfmt/x.mp2.wav
# Sample rates read from the files' own headers (nativerate.js, 2.9.041):
# WebM with Opus (48 kHz always) and with Vorbis at 44.1 kHz, ADTS AAC at 22.05 kHz.
mkdir -p rate
ffmpeg -loglevel error -y -f lavfi -i "sine=frequency=330:duration=6" -ac 2 -c:a libopus -b:a 64k rate/opus.webm
ffmpeg -loglevel error -y -f lavfi -i "sine=frequency=330:duration=6" -ac 2 -ar 44100 $vorbis -q:a 3 rate/vorbis.webm
ffmpeg -loglevel error -y -f lavfi -i "sine=frequency=330:duration=6" -ac 1 -ar 22050 -c:a aac -b:a 64k -f adts rate/mono.aac
# Files named like tracks already here (samename.js, 2.9.045): Session.mp3
# 5:00 then 6:00 (asked about in the review), Talk.mp3 5:00 then 0:30
# (a very different length: imported as new without asking).
mkdir -p samename/First samename/Second
ffmpeg -loglevel error -y -f lavfi -i "sine=frequency=310:duration=300" -ac 2 -b:a 96k samename/First/Session.mp3
ffmpeg -loglevel error -y -f lavfi -i "sine=frequency=320:duration=300" -ac 2 -b:a 96k samename/First/Talk.mp3
ffmpeg -loglevel error -y -f lavfi -i "sine=frequency=330:duration=360,volume=0.3" -ac 2 -b:a 96k samename/Second/Session.mp3
ffmpeg -loglevel error -y -f lavfi -i "sine=frequency=340:duration=30" -ac 2 -b:a 96k samename/Second/Talk.mp3
# Lengths against the recordings' own (lengths.js, 2.12.019): an .m4a (AAC,
# with the edit list ffmpeg writes), an MP3 with LAME's Info header, the same
# MP3 cut to half with its header kept (the header says 20 s, its frames
# about 10 s), and an MP3 with no header at all.
mkdir -p len
ffmpeg -loglevel error -y -f lavfi -i "sine=f=250:d=20,volume='0.2+0.15*sin(2*PI*t/7)':eval=frame" -ac 2 -ar 44100 -c:a aac -b:a 128k len/it.m4a
ffmpeg -loglevel error -y -f lavfi -i "sine=f=260:d=20,volume='0.2+0.15*sin(2*PI*t/7)':eval=frame" -ac 2 -ar 44100 -c:a libmp3lame -b:a 128k len/whole.mp3
head -c $(( $(wc -c < len/whole.mp3) / 2 )) len/whole.mp3 > len/cut.mp3 # (wc, not stat -c: a Mac's stat has no -c)
ffmpeg -loglevel error -y -f lavfi -i "sine=f=270:d=12,volume='0.2+0.15*sin(2*PI*t/5)':eval=frame" -ac 2 -ar 44100 -c:a libmp3lame -b:a 128k -write_xing 0 len/plain.mp3
