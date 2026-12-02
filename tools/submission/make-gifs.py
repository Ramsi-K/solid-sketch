"""Turns the frames from itch-media.mjs into GIFs for the itch.io page (development aid, not shipped).

Usage: <python with Pillow> tools/submission/make-gifs.py
Reads scratch/itch/frames/<name>/*.png, writes docs/images/itch/<name>.gif.
"""
from pathlib import Path
from PIL import Image

FRAMES = Path("scratch/itch/frames")
OUT = Path("docs/images/itch")
OUT.mkdir(parents=True, exist_ok=True)

# name: (target width, milliseconds per frame)
SETTINGS = {"turntable-torso": (480, 70), "angular-rounded": (960, 1400)}

for name, (width, ms) in SETTINGS.items():
    files = sorted((FRAMES / name).glob("*.png"))
    if not files:
        raise SystemExit(f"no frames for {name}; run itch-media.mjs first")
    frames = []
    for f in files:
        im = Image.open(f).convert("RGB")
        h = round(im.height * width / im.width)
        frames.append(im.resize((width, h), Image.LANCZOS).quantize(colors=128, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE))
    path = OUT / f"{name}.gif"
    frames[0].save(path, save_all=True, append_images=frames[1:], duration=ms, loop=0, optimize=True)
    print(path, len(frames), "frames", path.stat().st_size, "bytes")
