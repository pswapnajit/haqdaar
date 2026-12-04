"""Draw Haqdaar's illustrations as SVG files in this folder.

Hand-drawn style: near-black ink outlines, mint teal and coin yellow fills, sparkles.
Run: python3 kit/art/draw.py
"""
from pathlib import Path

INK = "#15171A"
TEAL = "#14B48C"
TEAL_SOFT = "#DDF4EC"
YELLOW = "#FFD54A"
YELLOW_SOFT = "#FFF3C4"
ORANGE = "#F2834A"
ORANGE_SOFT = "#FDE7DA"
WHITE = "#FFFFFF"
OUT = Path(__file__).parent


def sparkle(x, y, r, fill=TEAL, sw=2.2):
    """A four-point sparkle centred on (x, y)."""
    a, b = 0.1 * r, 0.31 * r
    return (f'<path d="M{x},{y - r} C{x + a},{y - b} {x + b},{y - a} {x + r},{y} '
            f'C{x + b},{y + a} {x + a},{y + b} {x},{y + r} C{x - a},{y + b} {x - b},{y + a} {x - r},{y} '
            f'C{x - b},{y - a} {x - a},{y - b} {x},{y - r} Z" fill="{fill}" stroke="{INK}" stroke-width="{sw}" stroke-linejoin="round"/>')


def face(x, y, s=1.0, color=INK):
    """Two dot eyes and a smile."""
    return (f'<circle cx="{x - 5 * s}" cy="{y - 2 * s}" r="{1.9 * s}" fill="{color}"/>'
            f'<circle cx="{x + 5 * s}" cy="{y - 2 * s}" r="{1.9 * s}" fill="{color}"/>'
            f'<path d="M{x - 5 * s},{y + 3 * s} C{x - 2.5 * s},{y + 6.5 * s} {x + 2.5 * s},{y + 6.5 * s} {x + 5 * s},{y + 3 * s}" '
            f'fill="none" stroke="{color}" stroke-width="{2.2 * s}" stroke-linecap="round"/>')


def line(d, sw=2.6, opacity=0.55):
    return f'<path d="{d}" fill="none" stroke="{INK}" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round" opacity="{opacity}"/>'


def rupee_coin(x, y, r=30):
    k = r / 30
    return (f'<g transform="translate({x} {y}) scale({k})">'
            f'<circle r="30" fill="{YELLOW}" stroke="{INK}" stroke-width="3.4"/>'
            f'<circle r="21" fill="none" stroke="{INK}" stroke-width="2" opacity="0.35"/>'
            f'<path d="M-9,-12 H10 M-9,-5 H10 M-4,-12 C8,-12 8,2 -4,2 H-8 L7,14" fill="none" stroke="{INK}" '
            f'stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></g>')


def sprout(x, y, s=1.0):
    return (f'<g transform="translate({x} {y}) scale({s})">'
            f'<path d="M-22,22 C-10,16 10,16 22,22" fill="none" stroke="{INK}" stroke-width="3.2" stroke-linecap="round"/>'
            f'<path d="M0,20 C0,8 0,0 1,-10" fill="none" stroke="{INK}" stroke-width="3.4" stroke-linecap="round"/>'
            f'<path d="M0,4 C-14,4 -21,-6 -20,-15 C-8,-15 0,-8 0,4 Z" fill="{TEAL}" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>'
            f'<path d="M1,-4 C15,-3 24,-14 22,-26 C8,-26 0,-17 1,-4 Z" fill="#9BE07A" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>'
            f'</g>')


def heart(x, y, s=1.0):
    return (f'<g transform="translate({x} {y}) scale({s})">'
            f'<path d="M0,20 C-30,2 -28,-22 -12,-22 C-6,-22 -2,-18 0,-13 C2,-18 6,-22 12,-22 C28,-22 30,2 0,20 Z" '
            f'fill="{ORANGE}" stroke="{INK}" stroke-width="3.4" stroke-linejoin="round"/>'
            f'<path d="M0,-9 V7 M-8,-1 H8" stroke="{WHITE}" stroke-width="4" stroke-linecap="round"/></g>')


def umbrella(x, y, s=1.0):
    return (f'<g transform="translate({x} {y}) scale({s})">'
            f'<path d="M0,-2 V18 C0,24 -8,24 -8,18" fill="none" stroke="{INK}" stroke-width="3.4" stroke-linecap="round"/>'
            f'<path d="M-26,-2 C-26,-22 26,-22 26,-2 C21,-6 14,-6 9,-2 C4,-6 -4,-6 -9,-2 C-14,-6 -21,-6 -26,-2 Z" '
            f'fill="{TEAL}" stroke="{INK}" stroke-width="3.4" stroke-linejoin="round"/>'
            f'<path d="M0,-20 C-5,-14 -9,-8 -9,-2 M0,-20 C5,-14 9,-8 9,-2" fill="none" stroke="{INK}" stroke-width="2.2" opacity="0.5"/>'
            f'<path d="M0,-20 V-25" stroke="{INK}" stroke-width="3" stroke-linecap="round"/></g>')


def avatar(x, y, fill, r=14):
    return (f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}" stroke="{INK}" stroke-width="2.8"/>'
            + face(x, y + 1, r / 14 * 0.8))


def check_badge(x, y, r=22, fill=TEAL):
    k = r / 22
    return (f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}" stroke="{INK}" stroke-width="3.2"/>'
            f'<path d="M{x - 10 * k},{y + 0.5 * k} L{x - 2.5 * k},{y + 8 * k} L{x + 11 * k},{y - 7.5 * k}" fill="none" '
            f'stroke="{WHITE}" stroke-width="{4.2 * k}" stroke-linecap="round" stroke-linejoin="round"/>')


def family_card(cx, cy, w=200, h=230, rot=-6):
    x0, y0 = cx - w / 2, cy - h / 2
    rows = ""
    k = w / 200
    head = 44 * k
    step = (h - head) / 3
    for i, fill in enumerate([TEAL, YELLOW, ORANGE]):
        ry = y0 + head + step * (i + 0.5)
        rows += avatar(x0 + 36 * k, ry, fill, 14 * max(k, 0.7))
        rows += line(f"M{x0 + 62 * k},{ry - 5 * k} L{x0 + w - 40 * k},{ry - 6 * k} M{x0 + 62 * k},{ry + 7 * k} L{x0 + w - 78 * k},{ry + 6 * k}", 2.6 * max(k, 0.8))
    return (f'<g transform="rotate({rot} {cx} {cy})">'
            f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" rx="16" fill="{WHITE}" stroke="{INK}" stroke-width="3.6"/>'
            f'<path d="M{x0 + 1.8},{y0 + head} V{y0 + 16} C{x0 + 1.8},{y0 + 7} {x0 + 7},{y0 + 1.8} {x0 + 16},{y0 + 1.8} '
            f'H{x0 + w - 16} C{x0 + w - 7},{y0 + 1.8} {x0 + w - 1.8},{y0 + 7} {x0 + w - 1.8},{y0 + 16} V{y0 + head} Z" fill="{TEAL_SOFT}"/>'
            f'<path d="M{x0},{y0 + head} H{x0 + w}" stroke="{INK}" stroke-width="3"/>'
            f'<rect x="{x0 + 18 * k}" y="{y0 + 14 * k}" width="{70 * k}" height="{16 * k}" rx="{8 * k}" fill="{TEAL}" stroke="{INK}" stroke-width="2.6"/>'
            f'<circle cx="{x0 + w - 26 * k}" cy="{y0 + 22 * k}" r="{6 * k}" fill="{YELLOW}" stroke="{INK}" stroke-width="2.4"/>'
            f'{rows}</g>')


def svg(name, view, body):
    (OUT / f"{name}.svg").write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{view}" role="img" aria-hidden="true">{body}</svg>\n')


def dashed(x1, y1, x2, y2):
    return (f'<path d="M{x1},{y1} Q{(x1 + x2) / 2 + (y2 - y1) * 0.12},{(y1 + y2) / 2 - (x2 - x1) * 0.12} {x2},{y2}" fill="none" '
            f'stroke="{INK}" stroke-width="2.6" stroke-dasharray="1 9" stroke-linecap="round" opacity="0.55"/>')


def token(x, y, inner, bg):
    return f'<circle cx="{x}" cy="{y}" r="44" fill="{bg}" stroke="{INK}" stroke-width="3.2"/>{inner}'


# Hero: one family card, four desks around it.
svg("hero", "0 0 540 440", "".join([
    dashed(200, 150, 112, 96), dashed(340, 150, 428, 96), dashed(200, 300, 112, 350), dashed(340, 300, 428, 350),
    token(96, 84, rupee_coin(96, 84, 24), YELLOW_SOFT),
    token(444, 84, sprout(444, 88, 1.05), TEAL_SOFT),
    token(96, 356, heart(96, 358, 1.0), ORANGE_SOFT),
    token(444, 356, umbrella(444, 356, 1.05), TEAL_SOFT),
    family_card(270, 222),
    check_badge(352, 318, 26),
    sparkle(270, 46, 15, YELLOW), sparkle(500, 212, 11), sparkle(36, 222, 10, YELLOW),
    sparkle(196, 398, 8), sparkle(470, 420, 7, YELLOW),
]))

# Step 1: the family card.
svg("step_card", "0 0 160 130", "".join([
    family_card(74, 68, 100, 104, -7).replace('rx="16"', 'rx="10"'),
    f'<g transform="translate(128 34) rotate(35)"><rect x="-6" y="-30" width="12" height="46" rx="3" fill="{YELLOW}" stroke="{INK}" stroke-width="2.8"/>'
    f'<path d="M-6,16 L0,28 L6,16 Z" fill="{WHITE}" stroke="{INK}" stroke-width="2.6" stroke-linejoin="round"/></g>',
    sparkle(22, 26, 8), sparkle(144, 104, 6, YELLOW),
]))

# Step 2: only the facts each desk reads.
svg("step_filter", "0 0 160 130", "".join([
    f'<path d="M38,40 H122 L92,78 V108 L68,116 V78 Z" fill="{WHITE}" stroke="{INK}" stroke-width="3.4" stroke-linejoin="round"/>',
    f'<path d="M38,40 H122" stroke="{INK}" stroke-width="3.4"/>',
    f'<circle cx="56" cy="22" r="8" fill="{ORANGE}" stroke="{INK}" stroke-width="2.6"/>',
    f'<circle cx="80" cy="16" r="8" fill="{TEAL}" stroke="{INK}" stroke-width="2.6"/>',
    f'<circle cx="104" cy="24" r="8" fill="{YELLOW}" stroke="{INK}" stroke-width="2.6"/>',
    f'<circle cx="80" cy="56" r="7" fill="{TEAL}" stroke="{INK}" stroke-width="2.6"/>',
    f'<path d="M126,20 L140,34 M140,20 L126,34" stroke="{INK}" stroke-width="3" stroke-linecap="round" opacity="0.6"/>',
    sparkle(24, 70, 8), sparkle(136, 96, 7, YELLOW),
]))

# Step 3: each desk's own agent answers.
svg("step_desk", "0 0 160 130", "".join([
    f'<path d="M30,52 L78,28 L126,52 Z" fill="{TEAL}" stroke="{INK}" stroke-width="3.2" stroke-linejoin="round"/>',
    f'<rect x="32" y="52" width="92" height="8" fill="{WHITE}" stroke="{INK}" stroke-width="2.8"/>',
    "".join(f'<rect x="{x}" y="60" width="10" height="38" fill="{WHITE}" stroke="{INK}" stroke-width="2.8"/>' for x in (42, 64, 86, 108)),
    f'<rect x="26" y="98" width="104" height="10" rx="2" fill="{YELLOW}" stroke="{INK}" stroke-width="3"/>',
    f'<path d="M78,28 V12" stroke="{INK}" stroke-width="2.8" stroke-linecap="round"/>',
    f'<path d="M78,12 L94,16 L78,20 Z" fill="{ORANGE}" stroke="{INK}" stroke-width="2.4" stroke-linejoin="round"/>',
    f'<path d="M112,10 H146 C150,10 152,12 152,16 V32 C152,36 150,38 146,38 H128 L120,46 L121,38 H112 C108,38 106,36 106,32 V16 C106,12 108,10 112,10 Z" fill="{WHITE}" stroke="{INK}" stroke-width="2.8" stroke-linejoin="round"/>',
    f'<path d="M120,24 L127,31 L139,18" fill="none" stroke="{TEAL}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>',
    sparkle(18, 30, 8, YELLOW),
]))

# Step 4: every verdict checked again.
svg("step_verify", "0 0 160 130", "".join([
    f'<path d="M70,14 C84,24 98,26 110,24 C112,62 100,92 70,110 C40,92 28,62 30,24 C42,26 56,24 70,14 Z" fill="{TEAL}" stroke="{INK}" stroke-width="3.4" stroke-linejoin="round"/>',
    f'<path d="M54,60 L66,72 L88,48" fill="none" stroke="{WHITE}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>',
    f'<circle cx="118" cy="86" r="18" fill="{YELLOW_SOFT}" stroke="{INK}" stroke-width="3.2"/>',
    f'<path d="M131,99 L146,114" stroke="{INK}" stroke-width="6" stroke-linecap="round"/>',
    line("M110,84 H126 M110,92 H121", 2.4, 0.6),
    sparkle(136, 28, 9, YELLOW), sparkle(22, 92, 7),
]))

# Desk icons.
svg("desk_pension", "0 0 120 120", "".join([
    rupee_coin(60, 68, 30), f'<path d="M30,96 H90" stroke="{INK}" stroke-width="3" stroke-linecap="round" opacity="0.4"/>',
    heart(92, 34, 0.45), sparkle(24, 30, 9), sparkle(100, 92, 6, YELLOW),
]))
svg("desk_kisan", "0 0 120 120", "".join([
    f'<circle cx="98" cy="26" r="11" fill="{YELLOW}" stroke="{INK}" stroke-width="3"/>',
    sprout(56, 70, 1.4), sparkle(22, 30, 8), sparkle(104, 90, 6, YELLOW),
]))
svg("desk_health", "0 0 120 120", "".join([
    heart(60, 64, 1.5), sparkle(22, 28, 8, YELLOW), sparkle(100, 26, 9), sparkle(104, 96, 6, YELLOW),
]))
svg("desk_finance", "0 0 120 120", "".join([
    umbrella(60, 58, 1.5), rupee_coin(84, 92, 12), sparkle(22, 30, 8, YELLOW), sparkle(104, 28, 7),
]))

# Closing mascot: a cheerful letter of entitlement with a seal.
svg("mascot", "0 0 220 200", "".join([
    f'<g transform="rotate(-5 110 104)">'
    f'<path d="M62,30 H138 L162,54 V170 C162,176 158,180 152,180 H62 C56,180 52,176 52,170 V40 C52,34 56,30 62,30 Z" fill="{WHITE}" stroke="{INK}" stroke-width="3.6" stroke-linejoin="round"/>'
    f'<path d="M138,30 V48 C138,52 140,54 144,54 H162" fill="{TEAL_SOFT}" stroke="{INK}" stroke-width="3.2" stroke-linejoin="round"/>'
    + face(106, 82, 1.7) +
    f'<circle cx="84" cy="92" r="6" fill="{ORANGE}" opacity="0.45"/><circle cx="128" cy="92" r="6" fill="{ORANGE}" opacity="0.45"/>'
    + line("M72,122 H140 M72,136 H124 M72,150 H132", 2.8) + '</g>',
    check_badge(158, 160, 26),
    f'<path d="M146,182 L140,198 L152,192 L158,200 L160,184" fill="{TEAL}" stroke="{INK}" stroke-width="2.6" stroke-linejoin="round"/>',
    sparkle(30, 60, 12, YELLOW), sparkle(190, 40, 10), sparkle(28, 150, 8), sparkle(196, 116, 7, YELLOW),
]))

# Favicon: the coin-yellow sparkle on teal.
(OUT / "favicon.svg").write_text(
    f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="{TEAL}"/>'
    f'{check_badge(32, 32, 18, "#0B8E6C").replace(f"stroke=\"{INK}\" stroke-width=\"3.2\"", "stroke=\"#FFFFFF\" stroke-width=\"3\"")}'
    f'{sparkle(50, 14, 7, YELLOW, 1.6)}</svg>\n')
print("drew", len(list(OUT.glob("*.svg"))), "svg files")
