# lacra

Find code with `blood map --docs lib`. After an edit, run `blood check`, then `blood test`.

## Style
- The least code that does the job. No options for later, and no wrapper that only adds a name. If two halves of a function have to pass each other more than about four things, it's one function.
- A comment says why, where the reason isn't obvious. It never tells what changed.
- A fact about one place in the code is a comment there. Anything wider goes in this file. Add no other Markdown.

## Scores
- SSIMULACRA 2 is its formula in float64. The C++ and Rust programs drift up to 1.91 points from it, so never tune toward them. Butteraugli is libjxl's `butteraugli_main`, rounding quirks included.
- The same input gives the same bits on every run and every `BLOOD_THREADS`. Add up float sums from threads by chunk number, never in the order they finish.
- Broken or overflowed input gives NaN or a typed failure. Never 100, never a trap.
- If a score moves, explain it or it's a bug. The same commit updates `.github/build.sh` and the README.
- Odd colour code usually copies libjxl or what viewers show, and the comment beside it says which. Scoring uses the exact sRGB curve and matrices; only Butteraugli gets libjxl's approximations. Linear 1.0 is 255 nits to SSIMULACRA 2 and 80 to Butteraugli.

## Building
- One `blood` command at a time in a tree. A second makes the first stop with "source was superseded".
- `-o lacra` writes the program to `./lacra`, so the library's folder is `lib/`.
- Other projects fetch `lib/` as a package. It can't have `.Path` dependencies, and names its siblings only by their workspace name.
- Don't make a type `priv` if other files call its methods with a dot. Keep it `pub` and make its fields `priv`.
- Claim a speedup only from old and new builds taking turns on a quiet machine, and say how many cores. Time one core as well as all, because all of them hide a slowdown. Under 3%, run it again.
- If it got slower for no reason you can see, look for a small function that used to be inlined.
- Every output in the README is real. Its one `c` block is compiled and checked by `.github/build.sh`.

## Tried, not worth it
- Our own JPEG encoder for `fit`: 10% faster for 2,100 lines, and it scored pixels it rebuilt and not the file it wrote.
- Building the smaller sizes in parallel: 5% of `fit` for 200 lines and a second copy of the scoring code.
