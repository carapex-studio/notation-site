// What the tablet on the home page shows, chapter by chapter.
//
// To update the tablet's UI: drop real Notation screenshots (landscape, the tablet's
// own shape 3392 × 2400, .webp or .png) into assets/screens/ and put their paths here.
// Any chapter left as null keeps the drawn stand-in.
//
//   write.start / write.end   a page before and after writing; the end shot is
//                              revealed line by line as you scroll.
//   read.start / read.end     a two-page PDF spread; the right page turns over
//                              to show the next spread.
//   library.start / .end      the library; the end shot fades in (e.g. a folder opened).
//   private.start             any calm screen; a "Saved" toast slides over it.
//
// The page's theme changes Frost → Night → Paper with the chapters, so take the
// write shots in Frost, the read shots in Frost night and the library shots in Paper.
// Made from the Play Store captures by tools/screens.py. write.page is where the paper starts
// (a fraction of the screen's height): the written page shows from there down.
window.NOTATION_SCREENS = {
  write:   { start: 'home/assets/screens/write-start.webp', end: 'home/assets/screens/write-end.webp', page: .196 },
  read:    { start: null, end: null },
  // Five · your own book: the spread read.end leaves open, and the spread after its page turns
  book:    { start: null, end: null },
  library: { start: 'home/assets/screens/library.webp', end: null },
  private: { start: 'home/assets/screens/private.webp' },
  // Screen recordings of the real app, one per chapter (tools/RECORDING.md, tools/clips.py).
  // Give the path without its ending ('assets/clips/write'); the .mp4 and its -first.jpg and
  // -last.jpg sit beside it. Once any clip is listed, the tablet shows the clips and leaves the
  // screenshots above and the drawn stand-ins aside. Each clip plays once when its chapter
  // arrives and rests on its last frame.
  clips: { write: null, calm: null, read: null, ask: null, library: null, paper: null }
};
