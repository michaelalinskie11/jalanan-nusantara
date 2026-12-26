"""Peta cahaya equirectangular Radiance RGBE untuk Studio."""
import math
from pathlib import Path
import sys


def panorama(w=256):
    h = w // 2
    data = bytearray(f"#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y {h} +X {w}\n", "ascii")
    for j in range(h):
        elevasi = math.pi * (.5 - (j + .5) / h)
        y = math.sin(elevasi)
        for i in range(w):
            a = math.tau * (i + .5) / w
            # Langit biru di atas, kabut hangat di ufuk, jalan gelap di bawah.
            t = math.exp(-5 * abs(y))
            dasar = (.32, .52, .93) if y > 0 else (.13, .095, .09)
            jarak = 1 - (math.cos(a - .72) * math.cos(elevasi - .14))
            surya = 65 * math.exp(-650 * jarak) + 4 * math.exp(-12 * jarak)
            rgb = [d * (1-t) + u * t + s * surya
                   for d,u,s in zip(dasar, (1.8, .84, .42), (1, .48, .17))]
            # Siluet atap dan tiang membentuk sela pada pantulan ufuk.
            if -.1 < y < .035 + .04 * math.sin(9*a) or (0 < y < .28 and i % 31 == 0):
                rgb = [.065, .055, .08]
            _, e = math.frexp(max(rgb))
            data.extend(int(v * 2**(8-e)) for v in rgb)
            data.append(e + 128)
    return data


if __name__ == "__main__":
    with Path(sys.argv[1]).open("xb") as tujuan:
        tujuan.write(panorama())
