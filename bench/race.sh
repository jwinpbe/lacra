#!/usr/bin/env bash
# The speed race from docs/index.html: each program scores docs/12.jpg against docs/moth.png as a
# whole process. Needs git, python3, Blood, Cargo, and CMake with highway, lcms2, libjpeg and libpng.
set -euo pipefail

CPP=81feacf6a5b0bbd7ec11b4a881a4615033ab0b10  # cloudinary/ssimulacra2
RUST=0.10.1 # fast-ssim2 on crates.io, by Imazen

repo=$(cd "$(dirname "$0")/.." && pwd)
cache=${XDG_CACHE_HOME:-$HOME/.cache}/lacra-race
blood=${BLOOD:-$(command -v blood || echo "$HOME/.blood/bin/blood")}
mkdir -p "$cache"

fetch() { # directory url revision
    [ -d "$1/.git" ] || git init -q "$1"
    git -C "$1" fetch -q --depth 1 "$2" "$3"
    git -C "$1" checkout -q --force "$3"
}

build_lacra() {
    cd "$repo"
    "$blood" build lacra.app.main --release --lto full -o "$cache/lacra"
}

build_cpp() {
    fetch "$cache/cpp" https://github.com/cloudinary/ssimulacra2 $CPP
    cmake -S "$cache/cpp/src" -B "$cache/cpp/build" -DCMAKE_BUILD_TYPE=Release
    cmake --build "$cache/cpp/build" --target ssimulacra2 --parallel "$(nproc)"
}

# fast-ssim2 behind the smallest program that uses every core. Its own command decodes the pictures one
# after the other and takes about 1.6 times as long.
build_rust() {
    mkdir -p "$cache/rust/src"
    cat >"$cache/rust/Cargo.toml" <<TOML
[package]
name = "race"
version = "0.0.0"
edition = "2024"
[dependencies]
fast-ssim2 = { version = "=$RUST", features = ["rayon"] }
image = { version = "=0.25.10", default-features = false, features = ["png", "jpeg"] }
rayon = "=1.12.0"
[profile.release]
lto = "thin"
codegen-units = 1
TOML
    cat >"$cache/rust/src/main.rs" <<'RS'
use fast_ssim2::{PixelFormat, PixelView, Ssimulacra2Config, compute_ssimulacra2_with_config};

fn main() {
    let args: Vec<String> = std::env::args().collect();
    let open = |path: &str| image::open(path).unwrap().into_rgb8();
    let (a, b) = rayon::join(|| open(&args[1]), || open(&args[2]));
    let (w, h) = a.dimensions();
    let view = |p| PixelView::new(p, w, h, w as usize * 3, PixelFormat::RGB8_SRGB).unwrap();
    let (a, b) = (view(a.as_raw()), view(b.as_raw()));
    println!("{}", compute_ssimulacra2_with_config(&a, &b, &Ssimulacra2Config::default()).unwrap());
}
RS
    RUSTFLAGS="-C target-cpu=native" cargo build --release --manifest-path "$cache/rust/Cargo.toml"
}

# Name and command of each program that built.
programs=()
try() { # name binary arguments...
    local name=$1
    echo "building $name..." >&2
    # Not in a condition, so that `set -e` stops at the first failed step.
    set +e
    (set -e; "build_${name,,}") >"$cache/build-$name.log" 2>&1
    local status=$?
    set -e
    if [ $status -ne 0 ]; then
        echo "COULD NOT BUILD $name, racing without it. See $cache/build-$name.log"
        return
    fi
    shift
    programs+=("$name" "$*")
}
try Lacra "$cache/lacra"
try Cpp "$cache/cpp/build/ssimulacra2"
try Rust "$cache/rust/target/release/race"
[ ${#programs[@]} -gt 0 ] || exit 1

echo
echo "CPU:    $(sed -n 's/^model name[^:]*: //p' /proc/cpuinfo | head -1)"
echo "Cores:  $(lscpu -p=core,socket | grep -v '^#' | sort -u | wc -l) physical, $(nproc) available"
echo "Lacra:  $(git -C "$repo" rev-parse HEAD)$([ -z "$(git -C "$repo" status --porcelain)" ] || echo ' with local changes'), $("$blood" --version)"
echo "C++:    cloudinary/ssimulacra2 $CPP (one core)"
echo "Rust:   fast-ssim2 $RUST (all cores)"
echo

# -I -S keeps Python small: a child's peak memory can't read lower than its parent's size.
python3 -I -S - "$repo/docs/moth.png" "$repo/docs/12.jpg" "${programs[@]}" <<'PY'
import os, sys, time

original, copy, *rest = sys.argv[1:]
programs = {name: command.split(" ") + [original, copy] for name, command in zip(rest[::2], rest[1::2])}
quiet = [(os.POSIX_SPAWN_OPEN, 1, os.devnull, os.O_WRONLY, 0)]

def start(name):
    return os.posix_spawn(programs[name][0], programs[name], os.environ, file_actions=quiet)

def finish(pid):
    _, status, usage = os.wait4(pid, 0)
    if status:
        sys.exit("a run failed")
    return usage

def median(xs):
    return sorted(xs)[len(xs) // 2]

times = {name: [] for name in programs}
peaks = {name: [] for name in programs}
order = list(programs)
for name in order:
    finish(start(name))
for round in range(41):
    for name in order if round % 2 == 0 else order[::-1]:
        before = time.perf_counter()
        usage = finish(start(name))
        times[name].append((time.perf_counter() - before) * 1000)
        peaks[name].append(usage.ru_maxrss / 1000 * 1.024)

# 320 checks of each, 16 going at once.
rates = {}
for name in order:
    before = time.perf_counter()
    running = {start(name) for _ in range(16)}
    left = 320 - 16
    while running:
        pid, status = os.wait()
        if status:
            sys.exit("a run failed")
        running.remove(pid)
        if left:
            running.add(start(name))
            left -= 1
    rates[name] = 320 / (time.perf_counter() - before)

print(f"{'':6} {'median of 41':>12} {'peak memory':>12} {'16 at once':>12}")
for name in order:
    label = "C++" if name == "Cpp" else name
    print(f"{label:6} {median(times[name]):9.1f} ms {median(peaks[name]):9.0f} MB {rates[name]:10.0f}/s")
PY
