"""Cuts the user's continuous voice-over into the 9 lines, places each on its scene, burns captions -> haqdaar-demo-final.mp4."""
import json, subprocess, re, os, textwrap
from PIL import Image, ImageDraw, ImageFont
SRC = os.path.expanduser('~/Downloads/Haqdaar.wav')
L = json.load(open('lines.json')); VID = 100.44
# speech spans of each line, from silencedetect (-35 dB, 0.25 s) on the take
spans = [(0.12, 11.44), (11.99, 17.89), (18.64, 25.42), (25.96, 32.94), (33.51, 50.57), (51.20, 61.97), (62.49, 69.18), (69.90, 83.35), (84.06, 91.95)]
os.makedirs('vo-mine', exist_ok=True)
place = []; prev_end = 0
for i, ((a, b), (slot, text)) in enumerate(zip(spans, L)):
    a0, b0 = max(0, a - 0.15), b + 0.15
    out = f'vo-mine/n{i}.wav'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{a0}', '-to', f'{b0}', '-i', SRC, '-af', 'afade=t=in:d=0.03,areverse,afade=t=in:d=0.06,areverse', '-ar', '48000', '-ac', '1', out], check=True)
    start = max(slot + 0.15, prev_end + 0.35) if i else 0.3
    place.append((start, b0 - a0, text)); prev_end = start + b0 - a0
assert prev_end < VID - 0.5, prev_end
json.dump(place, open('placements-mine.json', 'w'), indent=1)
# captions
font = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Bold.ttf', 30)
cues = []
for start, d, text in place:
    parts = re.split(r'(?<=[.:!?])\s+', text); chunks = []
    for p in parts:
        while len(p) > 90:
            cut = p.rfind(', ', 0, 90); cut = cut + 1 if cut > 30 else p.rfind(' ', 0, 90)
            chunks.append(p[:cut].strip()); p = p[cut:].strip()
        chunks.append(p)
    tot = sum(len(c) for c in chunks); at = start
    for c in chunks:
        span = d * len(c) / tot; cues.append((at, at + span, c)); at += span
os.makedirs('cc', exist_ok=True)
for k, (a, b, c) in enumerate(cues):
    rows = textwrap.wrap(c, 58); tw = max(font.getbbox(r)[2] for r in rows)
    im = Image.new('RGBA', (tw + 44, 40 * len(rows) + 22), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, im.width - 1, im.height - 1], 14, fill=(17, 19, 21, 215))
    for j, r in enumerate(rows): d.text(((im.width - font.getbbox(r)[2]) / 2, 9 + 40 * j), r, font=font, fill='white')
    im.save(f'cc/{k}.png')
cmd = ['ffmpeg', '-v', 'error', '-y', '-i', 'haqdaar-demo.mp4']
for i in range(len(place)): cmd += ['-i', f'vo-mine/n{i}.wav']
for k in range(len(cues)): cmd += ['-i', f'cc/{k}.png']
f = ''; labels = ''
for i, (start, _, _) in enumerate(place):
    ms = int(start * 1000); f += f'[{i+1}:a]adelay={ms}|{ms},apad[a{i}];'; labels += f'[a{i}]'
f += f'{labels}amix=inputs={len(place)}:normalize=0:duration=first,atrim=0:{VID},highpass=f=80,loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000[aout];'
prev = '0:v'; n = len(place) + 1
for k, (a, b, c) in enumerate(cues):
    f += f"[{prev}][{n+k}:v]overlay=(W-w)/2:H-h-34:enable='between(t,{a:.2f},{b:.2f})'[v{k}];"; prev = f'v{k}'
cmd += ['-filter_complex', f.rstrip(';'), '-map', f'[{prev}]', '-map', '[aout]', '-t', str(VID), '-c:v', 'libx264', '-preset', 'slow', '-crf', '25', '-tune', 'stillimage', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-ac', '2', '-movflags', '+faststart', 'haqdaar-demo-final.mp4']
subprocess.run(cmd, check=True)
for s, d, t in place: print(f'{s:6.2f} +{d:5.2f}  {t[:50]}')
