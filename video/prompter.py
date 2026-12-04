"""Builds prompter.mp4: the demo footage with the line to read underneath, after a 3-second countdown."""
import json, subprocess, textwrap, os
from PIL import Image, ImageDraw, ImageFont
LEAD = 3.0
W, VH, PH = 1280, 800, 270
lines = json.load(open('lines.json'))
dur = float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0','raw/demo.webm']).decode())
big = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Bold.ttf', 34)
small = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Bold.ttf', 20)
os.makedirs('panels', exist_ok=True)
def panel(path, text, nxt=None, color='#ffffff'):
    im = Image.new('RGB', (W, PH), '#111315'); d = ImageDraw.Draw(im)
    d.rectangle([0, 0, W, 5], fill='#12B48B')
    y = 22
    for row in textwrap.wrap(text, 62):
        d.text((40, y), row, font=big, fill=color); y += 44
    if nxt:
        d.text((40, PH - 34), 'NEXT: ' + textwrap.shorten(nxt, 105), font=small, fill='#7d848c')
    im.save(path)
inputs, chains = [], []
segs = []
for i in range(3):
    panel(f'panels/c{i}.png', f'Recording. Start reading in {3 - i}...', lines[0][1], '#FFD54A')
    segs.append((f'panels/c{i}.png', i, i + 1))
for i, (t, text) in enumerate(lines):
    end = lines[i + 1][0] if i + 1 < len(lines) else dur
    nxt = lines[i + 1][1] if i + 1 < len(lines) else None
    panel(f'panels/l{i}.png', text, nxt)
    segs.append((f'panels/l{i}.png', t + LEAD, end + LEAD))
cmd = ['ffmpeg', '-v', 'error', '-y', '-i', 'raw/demo.webm']
for p, _, _ in segs: cmd += ['-loop', '1', '-i', p]
f = f'[0:v]scale={W}:{VH},tpad=start_duration={LEAD}:start_mode=clone,pad={W}:{VH + PH}:0:0:#111315[v0]'
prev = 'v0'
for k, (_, a, b) in enumerate(segs):
    f += f";[{prev}][{k + 1}:v]overlay=0:{VH}:enable='between(t,{a:.2f},{b:.2f})'[v{k + 1}]"; prev = f'v{k + 1}'
cmd += ['-filter_complex', f, '-map', f'[{prev}]', '-t', f'{dur + LEAD:.2f}', '-r', '25', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '28', '-pix_fmt', 'yuv420p', 'prompter.mp4']
subprocess.run(cmd, check=True)
print('prompter.mp4', dur + LEAD)
