"""Burns the narration as captions into haqdaar-demo.mp4 -> haqdaar-demo-cc.mp4 (under 10 MB for upload)."""
import json, subprocess, textwrap, os, re
from PIL import Image, ImageDraw, ImageFont
W, H = 1440, 900
font = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Bold.ttf', 30)
lines = json.load(open('lines.json'))
def dur(p): return float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',p]))
cues = []
for i, (t, text) in enumerate(lines):
    start = t + (0.5 if i == 0 else 0.25); d = dur(f'vo/n{i}.wav')
    parts = re.split(r'(?<=[.:!?])\s+', text)
    chunks = []
    for p in parts:
        while len(p) > 90:
            cut = p.rfind(', ', 0, 90); cut = cut + 1 if cut > 30 else p.rfind(' ', 0, 90)
            chunks.append(p[:cut].strip()); p = p[cut:].strip()
        chunks.append(p)
    total = sum(len(c) for c in chunks); at = start
    for c in chunks:
        span = d * len(c) / total; cues.append((at, at + span, c)); at += span
os.makedirs('cc', exist_ok=True)
for k, (a, b, c) in enumerate(cues):
    rows = textwrap.wrap(c, 58)
    tw = max(font.getbbox(r)[2] for r in rows); th = 40 * len(rows)
    im = Image.new('RGBA', (tw + 44, th + 22), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, im.width - 1, im.height - 1], 14, fill=(17, 19, 21, 215))
    for j, r in enumerate(rows):
        rw = font.getbbox(r)[2]; d.text(((im.width - rw) / 2, 9 + 40 * j), r, font=font, fill='white')
    im.save(f'cc/{k}.png')
cmd = ['ffmpeg', '-v', 'error', '-y', '-i', 'haqdaar-demo.mp4']
for k in range(len(cues)): cmd += ['-i', f'cc/{k}.png']
f = ''; prev = '0:v'
for k, (a, b, c) in enumerate(cues):
    f += f"[{prev}][{k+1}:v]overlay=(W-w)/2:H-h-34:enable='between(t,{a:.2f},{b:.2f})'[v{k}];"; prev = f'v{k}'
cmd += ['-filter_complex', f.rstrip(';'), '-map', f'[{prev}]', '-map', '0:a', '-c:v', 'libx264', '-preset', 'slow', '-crf', '25', '-tune', 'stillimage', '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', 'haqdaar-demo-cc.mp4']
subprocess.run(cmd, check=True)
json.dump(cues, open('cues.json', 'w'), indent=1)
print(len(cues), 'cues')
