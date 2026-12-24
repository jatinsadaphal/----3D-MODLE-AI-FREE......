# Films every picture and floor of the tour from our own 3D and encodes each film as it finishes, about 10 minutes.
# First: node tools/film_stage.mjs (in another window). Then, in Git Bash from the project folder: bash tools/film_all.sh
F=film-work/frames; PY="${PYTHON:-py}"; rm -f film-work/done_*
# a job that hangs or fails is tried twice more
shoot() { timeout 280 node tools/film.mjs "$@" || timeout 280 node tools/film.mjs "$@" || timeout 280 node tools/film.mjs "$@" || { echo "FAILED $*"; return 1; }; }
film() {
  shoot stills film-work/ref 3840
  # the cabin and the meeting room from the top floor, where nothing stands before the glass
  SLOT=8 shoot stills film-work/ref8 3840 cabin,meeting && cp film-work/ref8/*.jpg film-work/ref/
  for s in minimal dark; do
    THEME=$s shoot stills film-work/ref_$s 2400 lounge
    SLOT=8 THEME=$s shoot stills film-work/ref_$s 2400 cabin,meeting
  done
  mkdir -p film-work/ref7; SLOT=7 shoot stills film-work/ref7 3840 plan7,games,play && cp film-work/ref7/*.jpg film-work/ref/
  shoot zoom film-work/zoom 3840 tower,plan,lounge,showroom,cafe
  SLOT=8 shoot zoom film-work/zoom 3840 cabin,meeting
  SLOT=7 shoot zoom film-work/zoom 3840 plan7,games,play
  for t in a intro b; do shoot take $F/$t 3840 $t 30 && touch film-work/done_$t; done
  for s in 4 5 7 8; do SLOT=$s shoot take $F/a$s 1920 a 30 && touch film-work/done_a$s; done
  for t in shop1 cafe1; do shoot take $F/$t 1920 $t 30 && touch film-work/done_$t; done
  touch film-work/done_all
}
lock() {
  for t in a intro b a4 a5 a7 a8 shop1 cafe1; do
    until [ -e film-work/done_$t ] || [ -e film-work/done_all ]; do sleep 2; done
    [ -e film-work/done_$t ] && "$PY" tools/lock.py --only $t || echo "MISSING $t"
  done
}
film & lock & wait
node tools/plans.mjs; "$PY" tools/lock.py --only stills --check; "$PY" tools/make_images.py; rm -f film-work/done_*
echo; cat public/tour/parts.json; echo; ls public/tour/*.mp4.* | sed 's/\.[0-9]*$//' | sort | uniq -c
echo ALLDONE
