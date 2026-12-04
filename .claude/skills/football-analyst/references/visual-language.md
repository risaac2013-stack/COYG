# Visual language

Our own identity. Reference channels are inspiration only: we don't use
their palette, board style, player art or layout as-is.

## Brand: The Gunners Fuse — *the spark before the shot*

- **Name**: The Gunners Fuse (English, always written in full). "Fuse" is set in red.
- **Tagline**: "The spark before the shot."
- **Official logo** (chosen Dec 2026): filled cream field cannon with a rope fuse
  and a sparkler spark, condensed wordmark "The Gunners **Fuse**" (Fuse in red) and a
  spaced grey tagline. Source `brand/source/gunners-fuse-logo-ai.png` (ElevenLabs
  image generation); keyed version `brand/gunners-fuse-logo-ai-alpha.png`; cannon
  alone `brand/gunners-fuse-emblem.png` (corner bug, avatar). Use these files —
  don't redraw the logo. **Never use or imitate a club crest** (the Arsenal cannon is
  a registered trademark; ours must stay visibly different).
- **Code fallback**: `brand/brand.js` (`GF.mark`, `GF.spark`, `GF.fuseBar`) for the
  animated spark and fuse bar, and where an image can't be loaded.
- **Signature device**: a fuse burning along the bottom edge as the progress bar
  (`GF.fuseBar`). The spark is the playhead.
- **Corner bug**: show name on a yellow block with the cannon, mode line under it
  (LIVE red · ANALYSIS yellow · REPLAY cyan · BOARD chalk).
- **End card**: question to the viewer, the goal-tally balls, then the lockup with tagline.
- **Assets**: `brand/gunners-fuse-logo.png`, `-avatar.png`, `-banner.png`, built from
  the official logo files above.

## House style: "Gunners Fuse Board"

Our version of the Sports Telestrator grammar (lemo-opuscar library), **without
match footage**: the "broadcast picture" is a drawn pitch seen through a 3D
camera, with illustrated players. Full spec: `brand/style-gunners-fuse-board/STYLE.md`.
In short: watch it, then take it apart — play at 1×, freeze (white flash, punch-in,
desaturate, spotlight), draw ring → line/area → one label, play on; the score bar
flips on the goal frame; segments are joined only by the yellow wipe; the top-down
board is reached once per video by flattening the picture.

## Type

- **Quicksand** for labels, titles, subtitles (700 titles/labels, 600 subtitles).
- **Barlow Condensed** 800 italic for packaging numbers (score, minutes, big data),
  600 spaced caps for small label lines.
- **IBM Plex Mono** 500 for the clock in the top-left.
- No handwriting fonts. Subtitles: one line, never wrapped — long lines are split in time.

## Colour roles (fixed)

| Role | Colour |
| --- | --- |
| Arsenal player we follow, the ball, main marker lines | `#FFD400` fluorescent yellow |
| Opponents (rings, block arrows) | `#3FD8FF` cyan |
| Space nobody covers | `#FF3B30` red patch, fill 0.36 + dashed edge |
| Pitch lines, neutral text | `#F4F1E8` chalk |
| Board pages | `#0C1411` with a faint 60 px grid |
| Brand red ("Fuse", spark core) | `#EF4135` |

Kits stay recognisable (Arsenal red body / white sleeves, Spurs white / navy) but the
**annotation** colours above carry the meaning.

## Players

Two layers:
- **On the pitch**: illustrated 2D players drawn in code (`drawPlayer` in each video's
  `scene.html`): skin tone, hair style, beard, kit, number and name on the back. Side
  view on the broadcast camera, back/front on reverse angles and board pages, ~2× life
  size so they read at broadcast distance.
- **Character cards** (figure card, portrait pop-ups): a stylised 3D game-character
  render, full body, bright club-style kit (red body, white sleeves, number), ball in
  hand, neutral studio light, cut out with background removal. First one: Eze
  (`videos/eze-jamais-deux-sans-trois/art/`). Generated with ElevenLabs image models;
  likeness references must be photos the user chose and takes responsibility for —
  we don't copy another channel's or game's character art.

## Goals

Goals are counted with **small footballs** (tally icons, `football()`): solid for a
scored goal, dashed with "?" for the one we're predicting.

## Data graphics

Horizontal bars with the focus team in red and others in grey, a league
average line, the value at the end of the bar, a source and "at time of
writing" line in small chalk text.

## Transitions — clean, few, consistent

| Transition | When |
| --- | --- |
| **Yellow wipe** (slanted band, dark edges, 0.34 s) | Between segments — the only segment transition |
| **Freeze** (white flash 0.1 s, punch 1.035→1, desaturate, spotlight) | Every analysis moment |
| **Pop-up** (scale with one overshoot, 300 ms) | Balls, pills, numbers |
| **Draw-on** | Marker lines, rings (clockwise), red circles |
| **Rewind** (◀◀, tracking bars) | Once, in the hook |
| **Flatten** (picture → top-down board) | Once per video, the summary |
| Hard cut | Angle changes inside a segment |

Rules: at most one transition type per cut; ease-out, never bouncy beyond
one overshoot; nothing slower than 500 ms except the part-title circle wipe.

## Music

- Our own or properly licensed tracks only: royalty-free libraries with a
  licence that covers YouTube, or generated music we hold rights to.
- Style: warm, rhythmic, modern (lo-fi house / chill electronic around
  100–118 BPM), no vocals under narration.
- Mix: music ducks to about −20 dB under the voice, lifts at part titles,
  drops out completely for one key "watch this" moment per video.
- Sound design: soft whoosh on speed pushes, light click on pop-ups — subtle.
