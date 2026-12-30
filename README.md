<p align="center">
  <img align="middle" src="docs/lacra.svg" width="44%" alt="Lacra">
  <img align="middle" src="docs/moth.png" width="49%" alt="A scarlet moth drawn in thousands of fine strokes">
</p>

# Lacra

[![BloodPkg](https://bloodpkg.org/badge/jwinpbe/lacra.svg)](https://bloodpkg.org/pkg/jwinpbe/lacra/)

Lacra is a quality checker for pictures and video. Shrink one and it tells you what you lost.

Lacra runs **SSIMULACRA 2** on a pair of pictures or every frame of a video. A perfect match scores 100, and a rough enough copy goes below zero. Lacra can also draw a map of the damage, score pictures with **Butteraugli**, or look for the smallest JPEG that scores well enough.

It's also faster and closer to the formula than the C++ and Rust versions of SSIMULACRA 2: across 72 test JPEGs it was never off by more than 0.000013 points, and they were off by up to 1.91 and 1.74.

It's written in pure Blood. In a Blood project, your tests can compare a frame with a picture you approved.

Download the `lacra` command and C library from the [releases page](https://github.com/jwinpbe/lacra/releases) for Linux x86-64 (x86-64-v3 CPU, glibc 2.34+), Linux arm64 (Armv8.2 with dot product, glibc 2.34+), or macOS 15 on Apple silicon. Or open [the site](docs/index.html) in a browser and score a picture of your own. It works from disk, and your picture never leaves your computer.

To build from source, install [Blood](https://blood-lang.org/) 0.0.25 and Clang 16 or newer:

```sh
blood pkg fetch
blood build lacra.app.main --release -o lacra
./lacra docs/moth.png docs/moth.png
```

## Finding a bad frame in a video

An average can hide a bad frame. In this two-second clip, 47 frames are perfect and one is damaged, and the average is still 98.91.

![48 frame scores showing a single dip at frame 23 to 47.67, with an average of 98.91](art/frame-23.svg)

<details>
<summary>Make both clips with FFmpeg</summary>

The two uncompressed clips take about 265 MB together.

```sh
ffmpeg -loop 1 -framerate 24 -i docs/moth.png -frames:v 48 -pix_fmt yuv444p master.y4m
ffmpeg -i master.y4m -vf "eq=contrast=0.9:enable='eq(n,23)'" copy.y4m
```

The scores above came from Blood 0.0.25 and FFmpeg 9.1 on Linux. Frame numbers start at zero.

</details>

`--verbose` prints the score of every frame, and `--graph` writes a chart like the one above as an SVG in the current directory:

```sh
./lacra video master.y4m copy.y4m --verbose --graph
```

```text
Frame 22: 100.00000000
Frame 23: 47.66691363
Frame 24: 100.00000000
```

For your own footage, align the first frames and match dimensions, because Lacra pairs frames in order. To score a single shot, add something like `--skip-frames 240 --frames 48`.

## Checking a Bloodshot render

[Bloodshot](https://github.com/anomalyco/bloodshot) makes films from Blood code. When a film is done, render it once as lossless RGB and once as the MP4 you'll send out, and Lacra scores every frame of the MP4. A score of 90 is about where people stop seeing a difference. Here is Bloodshot's Copper Relay example:

```sh
./target/copper_relay --render relay.rgb.mov
./target/copper_relay --render relay.mp4
./lacra video relay.rgb.mov relay.mp4 --min-score 90 --heat worst.png
```

```text
All 150 frames scored under 90.

Worst     85.74  frame 91
Mean      87.08

Heat map  worst.png
```

`worst.png` shows where the worst frame lost the most. Bloodshot's `print` preset makes a bigger file, 798 KB instead of 389 KB, and every frame of it passes:

```sh
./target/copper_relay --render print.mp4 --preset print
./lacra video relay.rgb.mov print.mp4 --min-score 90
```

```text
All 150 frames reached 90.

Worst     90.17  frame 91
Mean      91.20
```

## Scoring images and fitting JPEGs

```sh
ffmpeg -i docs/moth.png -pix_fmt yuvj444p -q:v 6 -frames:v 1 proof.jpg
./lacra docs/moth.png proof.jpg
```

At `-q:v 6`, the JPEG weighed **258 KiB** and scored **68.61**. At `-q:v 2`, it took **483 KiB** to reach **86.08**.

You can score several copies at once. The five JPEGs in `docs/` are named after their `-q:v` settings.

```sh
./lacra docs/moth.png docs/{2,6,12,24,31}.jpg | sort -n
```

```text
-3.10216179  docs/31.jpg
12.37992423  docs/24.jpg
47.30530861  docs/12.jpg
68.60954989  docs/6.jpg
86.07673707  docs/2.jpg
```

Without `sort`, they come out in the order you gave them.

Or name the score and let Lacra find the file:

```sh
./lacra fit docs/moth.png --score 80 -o moth.jpg
```

```text
379K -66% 80.62 moth.jpg
```

That is the new size, the change and the score. `--json` adds the exact bytes, the JPEG quality and the subsampling.

Give it several pictures and each new JPEG lands beside its original. If a JPEG would stay the same size or grow, Lacra skips writing the copy. Run it over `*.jpg` twice and it leaves its own `.fit.jpg` files alone:

```sh
./lacra fit docs/moth.png docs/2.jpg
```

```text
379K -66% 80.62 docs/moth.fit.jpg
351K -27% 80.72 docs/2.fit.jpg
```

A higher JPEG quality sometimes scores lower, so the search can miss a smaller file. On the 24 Kodak photos, at nine target scores each, trying every quality never found a smaller one.

## Error heat maps and Butteraugli

```sh
./lacra heat docs/moth.png docs/12.jpg -o heat.png
./lacra butteraugli docs/moth.png docs/12.jpg -o spots.png
```

| SSIMULACRA 2, score 47.31 | Butteraugli, distance 6.32 |
|---|---|
| ![The dark around the moth glows red and white. Its wings are mostly gray.](art/heat-12.jpg) | ![The moth's wings and body glow red and orange. The dark around it is mostly black.](art/butteraugli-12.jpg) |

Both maps show the same 164 KiB JPEG. Gray is fine, red is worse and white is worst. SSIMULACRA 2 finds most of the damage in the dark background: near-black pixels are 65% of the picture and carry 78% of the error. Butteraugli finds it in the moth.

A Butteraugli distance of 0 means identical. Under 1 the damage is hard to see, and over 2 it shows. The numbers match libjxl's `butteraugli_main`.

`heat` takes two videos as well. It scores every frame and draws the worst one, or just the one you name:

```sh
./lacra heat master.y4m copy.y4m
./lacra heat master.y4m copy.y4m --frame 23
```

## Scripting and CI

```sh
./lacra docs/moth.png proof.jpg --min-score 70 || echo "too rough"
./lacra butteraugli docs/moth.png proof.jpg --max-distance 2
./lacra docs/moth.png docs/{2,6,12}.jpg --json | jq -r 'max_by(.score).path'
```

The last one prints `docs/2.jpg`. With several copies, `--json` prints an array of `{"path":…,"score":…}`. A copy that can't be scored has an `error` in place of its `score`, and the rest still count.

For a video, name the frames that failed and keep a picture of the worst one:

```sh
./lacra video master.y4m copy.y4m --min-score 70 --heat worst.png
```

```text
1 of 48 frames scored under 70.

Worst     47.67  frame 23
Mean      98.91

Heat map  worst.png
```

When frames fail in several places, the report lists up to ten runs of them, worst first, and counts the rest. `--verbose` adds every frame's score, the median, the spread and the percentiles.

`worst.png` is written whether or not the video passes. With `--json`, `failed` lists every run in frame order and is empty when every frame passes.

Lacra exits with 2 if any picture or frame scores below `--min-score`, or if the Butteraugli distance exceeds `--max-distance`. Other errors give exit status 1, even if a score was too low. `--json` works with every command. With no command name, two pictures give a bare number and two videos the same report as `lacra video`. Add `--help` to any command to see its options, as in `./lacra image --help`.

## Speed and accuracy

Whole-process medians (decoding included) for scoring `docs/moth.png` (1120x820) against `docs/12.jpg` on an AMD BC-250 (8 cores, 16 threads, Linux). Run `bench/race.sh` to build and time all three on your machine.

| Scorer | All cores | 1 core | Peak memory (all / 1 core) | 16 processes at once |
|---|---:|---:|---:|---:|
| Lacra | 16 ms | 34 ms | 16 MB / 13 MB | 270 / s |
| [fast-ssim2](https://github.com/imazen/fast-ssim2) (Rust, rayon) | 67 ms | 169 ms | 167 MB / 99 MB | 46 / s |
| [cloudinary/ssimulacra2](https://github.com/cloudinary/ssimulacra2) (C++, 1 core) | 173 ms | 173 ms | 159 MB / 159 MB | 48 / s |

To check accuracy, all three scored 72 JPEGs made from the 24 Kodak photos, and the results were compared with the SSIMULACRA 2 formula worked out in 64-bit floats. Lacra was never off by more than 0.000013 points. `fast-ssim2` was off by up to 1.74, and Cloudinary's scorer by up to 1.91. Both use a recursive blur in 32-bit floats, which builds up rounding error at high quality. Lacra uses a direct nine-tap blur.

Where the speed comes from:

- [The metric](lib/metric.blood) scores each block at two sizes in one pass, with only ten rows of blur data in cache. `fast-ssim2` goes over the full picture 17 times and Cloudinary's scorer 23. Lacra's next pass is over a copy with a sixteenth of the area.
- With two tall, opaque PNGs, the top is scored while the bottom is still compressed. Two threads [inflate the files](lib/inflate_stream.blood), two [rebuild the rows](lib/stream.blood), and the rest score each block as soon as both pictures have it.
- For [video](lib/video.blood), each thread scores a pair of frames by itself and reuses its memory for the next pair. The scores are still reported in order.

## Blood library

The scorer is a library, `lacra`. The command in [`cli/`](cli/main.blood) is built on it. Add it to your `package.blood` with this repository's Git address, then run `blood pkg lock`:

```blood
Package {
    name: "proof"
    entry: "proof.main"
    deps: [Dep {
        name: "lacra"
        source: .Git { url: "https://github.com/jwinpbe/lacra.git", branch: "main", path: "lib" }
        caps: [.Fs, .Process, .Scheduler, .Stdio]
    }]
}
```

```blood
namespace proof

pub fn main() needs { std.sys.Fs, std.sys.Process, std.sys.Stdio }
    fails { std.sys.IoError, lacra.Mismatch, lacra.Unreadable }
{
    provide { std.tasks.PoolTasks } {
        let score = lacra.score_files("original.png", "copy.jpg")?
        std.sys.Stdio.write_out("$score\n")?
    }
}
```

For pictures already in memory, call `lacra.score_pixels(original, distorted, w, h, .Rgb8)`. It needs only `std.tasks.Tasks` and never touches a file. `blood check` covers the whole library though, so your `package.blood` still has to grant all four capabilities.

`heat_pixels` and `butter_pixels` take the same arguments. `fit_pixels(rgba, w, h, at_least)` takes one picture and a target score. All three work in memory.

To score many copies of one picture, open the original once with `Master.open` for files or `Reference.new` with `Picture.new` for decoded pictures. To try several JPEG settings yourself, prepare the RGBA pixels once with `Original.new` and call `Original.attempt` for each setting.

## Picture tests in Blood

`lacra.snapshot` compares a picture with one you approved earlier, and the test passes if they look alike.

```blood
namespace painter

test "the cover still looks right" {
    provide { std.sys.Host, std.tasks.PoolTasks } {
        lacra.snapshot.check(cover(), "cover.png")?
    }
}
```

The first run fails and saves `cover.new.png`. If it looks right, keep it with `LACRA_UPDATE=1 blood test`. Later, a picture that scores under 90 fails the test and leaves its heat map in `cover.heat.png`.

```blood
Package {
    name: "painter"
    deps: [Dep { name: "image", source: .Blood }]
    test_deps: [Dep {
        name: "lacra.snapshot"
        source: .Git { url: "https://github.com/jwinpbe/lacra.git", branch: "main", path: "snapshot" }
        caps: [.Env, .Fs, .Process, .Scheduler, .Stdio]
    }]
    grants: [Grant { via: ["lacra.snapshot", "lacra"], caps: [.Fs, .Process, .Scheduler, .Stdio] }]
}
```

## C library

```sh
blood build cabi --release --emit cdylib --emit-header lacra.h -o liblacra.so
cc proof.c -L. -llacra -o proof
LD_LIBRARY_PATH=. ./proof
```

```c
#include <stdio.h>
#include "lacra.h"

int main(void) {
    double score;
    if (lacra_score_files("original.png", "copy.jpg", &score) != 1) return 1;
    printf("%.8f\n", score);
}
```

Each function returns 1 on success and any other number on failure; `score` holds a result only on success. `lacra_score_rgb8` takes two packed 8-bit sRGB buffers instead of files, and the header lists the other statuses.

A caller that unloads the library with `dlclose` must open it with `RTLD_NODELETE`. The library is tested on Linux x86-64 and arm64, and on macOS 27 on Apple silicon.

## Formats and limits

- PNG, JPEG, WebP, PFM and raw Y4M are decoded directly. JPEG XL, AVIF and other video inputs use `ffmpeg`, and VapourSynth scripts use `vspipe`. PFM values are read as sRGB, as libjxl does, not as linear light.
- EXIF orientation is applied when two files disagree on orientation; a copy without an orientation tag is compared as stored.
- Both inputs must have the same dimensions, at least 8x8. AVIF alpha is ignored. EXR and HEIC are not supported. Table-based ICC profiles, which most CMYK files carry, are ignored with a warning.
- PQ and HLG are read from video tags or a still image's `cICP` chunk and scored as HDR. The `--src-*` and `--dst-*` options override video tags, and Lacra warns when only one side is HDR.
- Keep one implementation throughout a comparison, because the C++ and Rust scorers can differ from the 64-bit formula by up to 1.91 and 1.74 points at high quality.

Lacra is [MIT licensed](LICENSE). It follows [Cloudinary's SSIMULACRA 2](https://github.com/cloudinary/ssimulacra2), [rust-av's image and video tools](https://github.com/rust-av/ssimulacra2) and [libjxl's Butteraugli](https://github.com/libjxl/libjxl). Their licences are in [THIRD_PARTY.md](THIRD_PARTY.md); downloads also carry Blood's. The site sets [Ocellus](art/ocellus.py) alongside [Alegreya](docs/alegreya-OFL.txt) and [IBM Plex Mono](docs/ibm-plex-mono-OFL.txt).
