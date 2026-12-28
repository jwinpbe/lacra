#!/usr/bin/env bash
# Installs the pinned Blood, tests Lacra, and leaves a tested release archive in dist/.
set -euo pipefail
cd "$(dirname "$0")/.."

blood_version=0.0.25
case "$(uname -sm)" in
    "Linux x86_64") platform=linux-x86_64 sha=0c5e90877eda2a174500dbe02f37b35b0c5e771a7e60919b3eb42cb517fd7e84 ;;
    "Linux aarch64") platform=linux-arm64 sha=68a0dd09f4386ee8a39c4120857e015fc94afa1830ca98341bb7a0fb294b2249 ;;
    "Darwin arm64") platform=macos-arm64 sha=d480f13c805a11a829297fd5dcc9cb0cef71fbcbbacae87725dd3edaabdbe566 ;;
    *) echo "unsupported: $(uname -sm)" >&2; exit 1 ;;
esac

tmp=$(mktemp -d)
toolchain=$tmp/blood
mkdir "$toolchain"
curl -fsSL --retry 3 -o "$tmp/blood.tar.gz" \
    "https://github.com/anomalyco/blood/releases/download/v$blood_version/blood-$blood_version-$platform.tar.gz"
echo "$sha  $tmp/blood.tar.gz" | shasum -a 256 -c
tar -xzf "$tmp/blood.tar.gz" -C "$toolchain"
export PATH="$toolchain:$PATH"
[ -z "${GITHUB_PATH:-}" ] || echo "$toolchain" >>"$GITHUB_PATH"

blood --version
"${BLOOD_CC:-clang}" --version | head -1
blood pkg fetch
blood check
blood test

name=lacra-${VERSION:?}-$platform
out=dist/$name
mkdir -p "$out"
blood build lacra.app.main --release --lto full -o "$out/lacra"

score() { # expected actual
    echo "expected $1, got $2"
    awk -v a="$1" -v b="$2" 'BEGIN { d = a - b; exit !(b != "" && d <= 0.0001 && d >= -0.0001) }'
}
while read -r copy expected; do
    score "$expected" "$("$out/lacra" docs/moth.png "docs/$copy")"
done <<'SCORES'
2.jpg 86.07673707
6.jpg 68.60954989
12.jpg 47.30530861
24.jpg 12.37992423
31.jpg -3.10216179
moth.png 100
SCORES

# The C library, checked with the C example in the README.
library=liblacra.so
[ "$platform" != macos-arm64 ] || library=liblacra.dylib
blood build cabi --release --emit cdylib --emit-header "$out/lacra.h" -o "$out/$library"
# Otherwise a program linked against it looks for it where it was built.
[ "$platform" != macos-arm64 ] || install_name_tool -id "@rpath/$library" "$out/$library"
sed -n '/^```c$/,/^```$/{/^```/!p;}' README.md >"$tmp/proof.c"
cc "$tmp/proof.c" -I"$out" -L"$out" -llacra -Wl,-rpath,"$PWD/$out" -o "$tmp/proof"
cp docs/moth.png "$tmp/original.png"
cp docs/12.jpg "$tmp/copy.jpg"
score 47.30530861 "$(cd "$tmp" && ./proof)"

cp LICENSE THIRD_PARTY.md "$out"
# Blood's runtime and libraries are compiled in.
mkdir "$out/blood"
cp "$toolchain"/{LICENSE,THIRD-PARTY-NOTICES.md,UNICODE-LICENSE.txt} "$out/blood"
tar -czf "dist/$name.tar.gz" -C dist "$name"
(cd dist && shasum -a 256 "$name.tar.gz" | tee "$name.tar.gz.sha256")
