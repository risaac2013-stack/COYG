# Gunners Fuse Board — Style Prompt

> The TV football analysis segment, without the footage: a drawn broadcast picture (pitch, stands, goals seen through a real 3D camera) with illustrated players. Play it at 1×, freeze, draw on it — rings under feet, marker lines, a red patch for the space nobody covered — play on, change angle, and once per film flatten the picture into the top-down board. Packaged as **The Gunners Fuse**: corner bug, score bar, yellow wipe, a burning fuse as the progress bar. 16:9 (1920×1080) for long videos and capsules; a 9:16 cut re-lays the packaging, never the grammar.
> Based on lemo-opuscar **Sports Telestrator**. References (grammar only): pundit touch-screen segments and tactics explainer channels. Never copy a broadcaster's or channel's logo, fonts, colours, idents, frames or graphics.

## 1. Essence, and what it is not
1. **Watch it, then take it apart.** A freeze always follows play.
2. **One freeze, one finding.** One label, at most two groups of lines.
3. **Drawn on the picture.** Rings, lines and patches live in pitch coordinates and go through the same camera as the players, so they sit on the grass.
4. **Only sourced numbers.** Minutes, scores, sequences come from match reports (`FACTS`/script fact-check table). Positions are illustrative and say so ("positions approximate"). Opinion carries an **OUR READ** tag.
5. **Studio energy** — bright marker lines, a flash and a punch on every freeze, the music dipping with the picture.

Not a highlight reel, not an infographic. Board pages (record card, data card) are allowed between pitch segments; the flattened board appears once.

## 2. Frame and layout (1920×1080)
- **Corner bug** top right (x 1452–1880, y 38–114): dark tile with the cannon emblem (`brand/gunners-fuse-emblem.png`), yellow block with "The Gunners Fuse", mode line below (LIVE red dot · ANALYSIS yellow · REPLAY cyan · BOARD chalk).
- **Score bar** bottom right (x 1392–1880, y 926–996): HOME n – n AWAY + minute in a yellow box; the number rolls on the goal frame (0.5 s, yellow flash).
- **Clock** top left (x 40–370, y 38–90), IBM Plex Mono: ▶ / ▶½ / ❚❚ / ◀◀ + the match minute (never invented seconds; "45:35" only where a source gives it).
- **Subtitles** one line, Quicksand 600 38 px, black bar 0.64 with a 4 px yellow top edge, centred at x 880 and kept left of the score bar; words light up as they are spoken.
- **Fuse progress bar** along y 1066.
- **Labels**: dark card, coloured left bar, Quicksand 700 40 px + Barlow Condensed 600 21 px spaced caps in the role colour, placed in empty grass or stands.

## 3. Editing grammar
- Inside a play: live 1× → freeze ① → slow (0.6–0.85×) → freeze ② → play on to the goal → (hard cut) reverse angle for the finish when the side of the goal matters.
- Freeze 1.5–2.4 s; longer only with a second action inside.
- Between segments: only the yellow wipe (0.34 s, slanted band with dark edges, left → right). Inside a segment: hard cuts.
- Once per film: **rewind** (◀◀, tracking bars) in the hook; **flatten** to the top-down board for the summary.

## 4. Colour roles
| Role | Colour |
|---|---|
| Player we follow, the ball, main marker lines | `#FFD400` |
| Opponents | `#3FD8FF` |
| Space | `#FF3B30` fill 0.36 + dashed edge |
| Pitch lines, neutral | `#F4F1E8` |
| Board | `#0C1411` + 60 px grid at 4.5 % |
| Brand red ("Fuse", spark, OUR READ) | `#EF4135` / `#FF3B30` |
Kits stay recognisable (Arsenal red/white sleeves, Spurs white/navy, GK lime) — annotation colours carry the meaning.

## 5. Type
Quicksand (labels, titles, subtitles) · Barlow Condensed 800 italic (numbers) and 600 spaced caps (small lines) · IBM Plex Mono 500 (clock). All OFL, via @fontsource. No handwriting fonts.

## 6. Motion and drawing
- Freeze entry: white flash 0.1 s (0.55) + punch 1.035 → 1 in 0.35 s + desaturate 42 % + cool cast + heavier vignette, then a 1.2 % creep. Rings and patches are drawn **between** the pitch and the players (vivid, under the feet); lines and labels on top; all under the same punch transform.
- Spotlight: outside an ellipse darkens to 0.42.
- Marker line: black outline (w+6, 0.55) + coloured core with glow 18 + white highlight; drawn along its length, arrowhead pops in the last 10 %, small deterministic wobble. Dashed = intended/future (pass, run), solid = what happened.
- Ring: true ground circle (r 1.55 m) projected by the camera, drawn clockwise, outer dashed ring rotating at 60 px/s.
- Ball: a real football (pentagons) with a ground shadow and a 0.24 s yellow comet trail on shots.
- Goals counted with **small footballs**: solid = scored, dashed + "?" = the one we predict.

## 7. The drawn picture
- Camera: pinhole 3D camera. Main broadcast camera high on the near side (≈80 m back, 27 m up), Arsenal attacking right. Reverse angle behind the shooter: right of screen = right of the goal.
- Pitch: FIFA dimensions, mowing stripes every 5.25 m, lines 12 cm (min 1.4 px); goals with nets that bulge on the goal frame; stands as tilted planes with a crowd of coloured dots in the home side's colours; blank ad boards (no brands).
- Players: illustrated 2D rigs (`drawPlayer`): side view on the main camera, back/front on reverse angles and board pages. Per player: skin tone, hair style (short, side, curly, long), beard, kit, number + name on the back. Drawn 2× life size on the main camera. Close-ups use character cards: a stylised 3D game-character render of the player (cut-out PNG), shown as a full-body figure card or a portrait pop-up (bottom-left, 250×330, top 40 % of the figure).
- Portrait cards from reference photos only when we hold the rights (user's own, CC BY/CC0); otherwise the back-view figure with name and number.

## 8. Sound palette
Voice (the user's ElevenLabs clone) → music bed at −23 dB, side-chained under the voice and dropped to half during every freeze → synthesised foley: whoosh on wipes, shutter + low thump on freezes, pops for tally balls, a bright chord on the score flip, a thump for OUT pills. Master −14 LUFS / −1 dBTP.

## 9. Native moves
Freeze and draw · tracked rings in pitch coordinates · score-bar flip on the goal frame · reverse angle for the finish · rewind · perspective flatten into the board (the same projection blended into a top-down map) · data card · goal tally balls.

## 10. Engine
Canvas 2D, one page, deterministic `window.renderAt(t)`; segments with a play clock (`[[sceneT, playT]…]`, flat pieces are freezes); Playwright frame capture at 30 fps → ffmpeg; `out/cues.json` drives the foley and the music dips.

## 11. Pitfalls
- State leaking between draws (textAlign, letterSpacing) garbles packaging text: set them explicitly.
- Reverse-angle cameras need near-plane clipping (`path3`).
- Scores must match the moment (41' is 1–0 → 2–0 after Trossard's 36' opener).
- Never state a number the reports don't give.
