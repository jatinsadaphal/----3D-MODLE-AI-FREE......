# Every page test, two at a time. Needs npm run preview. bash tools/test_all.sh <outDir>
O="$1"; B=http://localhost:5191; mkdir -p "$O"
r() { n=$1; shift; node "$@" > "$O/z_$n.txt" 2>&1; }
one() {
  for p in levels places1 places2 walk bikes rest; do r "explore_desktop_$p" tools/test_explore.mjs $B desktop $p "$O"; done
  r tour_desktop tools/test_tour.mjs $B desktop "$O/tour"
  r zoom_desktop tools/test_zoom.mjs $B desktop "$O/zoom"
  r sizes tools/tour_sizes.mjs $B "$O/sizes"
}
two() {
  for p in levels places1 places2 walk bikes rest; do r "explore_phone_$p" tools/test_explore.mjs $B phone $p "$O"; done
  r tour_phone tools/test_tour.mjs $B phone "$O/tour"
  r zoom_phone tools/test_zoom.mjs $B phone "$O/zoom"
  r memory tools/test_memory.mjs $B
  r widths tools/widths.mjs $B
  r new tools/test_new.mjs $B "$O/new"
}
one & two & wait
for f in "$O"/z_*.txt; do echo "$(basename "$f" .txt) $(grep -c ^pass "$f") pass, $(tail -1 "$f" | cut -c1-60)"; grep "FAIL\|rror:" "$f" | cut -c1-220; done
echo TESTSDONE
