#!/usr/bin/env bash
# Builds Lacra for the page, twice: module.js runs in every browser with WebAssembly SIMD, and
# module-relaxed.js is about three times as fast in those with relaxed SIMD too. painter.js paints the
# moths in browsers without WebGL. A page opened from disk can't fetch a file, so each module goes into
# a script. Needs LLVM and binaryen.
set -euo pipefail
cd "$(dirname "$0")/.."
blood=${BLOOD:-$(command -v blood || echo "$HOME/.blood/bin/blood")}
copy=${XDG_CACHE_HOME:-$HOME/.cache}/lacra-web
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

build() { # package, name, what it is, options for Blood; in the current directory
    "$blood" build "$1" --release "${@:4}" --emit cdylib --target wasm32-unknown-unknown -o "$tmp/$2.wasm" >"$tmp/$2.log" 2>&1 ||
        { cat "$tmp/$2.log" >&2; return 1; }
    wasm-opt -O3 --all-features "$tmp/$2.wasm" -o "$tmp/$2.opt"
    { printf '// %s as WebAssembly, from web/build.sh.\nMODULE = "' "$3"; base64 -w0 "$tmp/$2.opt"; printf '"\n'; } >"$tmp/$2.js"
}

# The library goes through f64 on WebAssembly. A copy of it asks for the real instruction instead,
# and relaxed-ld supplies one.
relaxed() {
    mkdir -p "$copy"
    rsync -a --delete --exclude .blood --exclude .git --exclude /blood --exclude /docs --exclude /build ./ "$copy/"
    cd "$copy"
    sed -i 's/^    if !(std.os.target() is .Wasm) { \(return .*\) }$/    \1/' lib/simd.blood
    BLOOD_WASM_LD=$copy/web/relaxed-ld build web module-relaxed Lacra
}

# Full link-time optimisation makes module.js 8% faster, and module-relaxed.js 16% slower.
{ build web module Lacra --lto full && build moth painter 'The painter of moths' --lto full; } &
(relaxed) &
wait %1
wait %2
cp "$tmp"/module.js "$tmp"/module-relaxed.js "$tmp"/painter.js docs/
ls -l docs/module*.js docs/painter.js
