# /// script
# dependencies = ["numpy==2.3.5", "pillow==12.0.0"]
# ///
"""Run uv run art/damage.py CLEAN.mp4 LACRA to build docs/damage, the heat map of every film frame.

CLEAN.mp4 is art/flight.html's 120 frames before encoding. LACRA is the built command.
"""

import re
import struct
import subprocess
import sys
import tempfile
import zlib
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image

W, H, COUNT, CELL = 1120, 840, 120, (384, 288)
docs = Path(__file__).parent.parent / "docs"
clean, lacra = sys.argv[1:]


def frames(path):
    """Every frame as 16-bit RGB. The clean film has its colour at full size, the copy at half. There it's repeated over 2 by 2 pixels, as lacra video does it."""
    small = path != clean
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-frames:v", str(COUNT), "-f", "rawvideo", "-"], check=True, capture_output=True).stdout
    size = W * H * 3 // 2 if small else W * H * 3
    for i in range(COUNT):
        one = np.frombuffer(raw, np.uint8, size, i * size).astype(float)
        y, rest = one[:W * H].reshape(H, W), one[W * H:]
        if small:
            u, v = (c.reshape(H // 2, W // 2).repeat(2, 0).repeat(2, 1) for c in np.split(rest, 2))
        else:
            u, v = (c.reshape(H, W) for c in np.split(rest, 2))
        y, u, v = (y - 16) / 219, (u - 128) / 224, (v - 128) / 224
        r, b = y + 1.5748 * v, y + 1.8556 * u
        rgb = np.stack([r, (y - .2126 * r - .0722 * b) / .7152, b], 2)
        yield (rgb.clip(0, 1) * 65535).round().astype(">u2")


def png(path, rgb):
    """A PNG that says its samples are to the power of 2.4, which is how lacra reads video. Pictures are otherwise read as sRGB."""
    chunk = lambda name, data: struct.pack(">I", len(data)) + name + data + struct.pack(">I", zlib.crc32(name + data))
    rows = b"".join(b"\0" + row.tobytes() for row in rgb)
    path.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">2I5B", W, H, 16, 2, 0, 0, 0)) +
                     chunk(b"gAMA", struct.pack(">I", 41667)) + chunk(b"IDAT", zlib.compress(rows, 1)) + chunk(b"IEND", b""))


with tempfile.TemporaryDirectory() as tmp:
    tmp = Path(tmp)

    def heat(job):
        i, a, b = job
        one, two, out = (tmp / f"{i}{end}.png" for end in "abh")
        png(one, a)
        png(two, b)
        said = subprocess.run([lacra, "heat", one, two, "-o", out], check=True, capture_output=True, text=True).stdout
        picture = Image.open(out).convert("RGB").resize(CELL, Image.LANCZOS)
        for f in (one, two, out):
            f.unlink()
        return float(re.search(r"Score: (\S+)", said)[1]), picture

    with ThreadPoolExecutor(8) as crew:
        done = list(crew.map(heat, zip(range(COUNT), frames(clean), frames(str(docs / "flight.mp4")))))

said = [float(n) for n in re.search(r"FRAMES = \[(.*?)\]", (docs / "data.js").read_text())[1].split(",")]
off = [abs(score - n) for (score, _), n in zip(done, said)]
print(f"furthest from FRAMES: {max(off):.3f} at frame {off.index(max(off))}")
(docs / "damage").mkdir(exist_ok=True)
for i, (_, picture) in enumerate(done):
    picture.save(docs / "damage" / f"{i}.webp", quality=50, method=6)
