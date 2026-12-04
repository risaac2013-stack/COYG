# Visual language

Our own identity. Reference channels are inspiration only: we don't use
their palette, board style, player art or layout as-is.

> Brand name, logo and final colours are **TBD with the user**. The values
> below are the working proposal.

## Type

- **Quicksand** for everything (Google Font, OFL licence). Weights: 700 for
  titles and callouts, 600 for labels, 500 for captions.
- Titles in sentence case, not ALL CAPS — Quicksand's rounded shapes look
  calm and confident that way, and it separates us from the shouty look.
- Numbers big and tabular (`font-variant-numeric: tabular-nums`).

## Palette (proposal: "chalk and ink")

| Role | Colour | Use |
| --- | --- | --- |
| Ink (background) | `#14161B` | Board surround, title cards |
| Slate pitch | `#1E242C` with lines `#E9E4D8` at 35% | The board |
| Chalk | `#E9E4D8` | Text, lines, neutral players |
| Signal red | `#EF4135` | Our focus team / key highlight |
| Warm gold | `#F2B33D` | Second highlight: space, lanes, triangles |
| Cool grey | `#7D8794` | Opponents, de-emphasised elements |

One highlight colour per idea. Red = the team we're analysing; gold = the
space or connection we want the viewer to look at.

## The board

- Top-down pitch, subtle mowing stripes, rounded corners on the frame.
- Players are **tokens**: filled circle + shirt number; name label appears
  only when the player is mentioned.
- Movement: solid arrow = player run, dashed = pass, dotted = ball path
  previewed.
- Space: soft gold fill with rounded corners; lanes as gold bands.
- Connections: thin chalk lines forming triangles, drawn on in sequence.
- Distances: small pill labels ("6 m") only when the data supports it.
- Focus: dim everything else to 40% and ring the subject, rather than adding
  more arrows.

## Player visuals

Our own, never copied photos. Options (user to choose):

1. **Player card** — token-style portrait frame with kit colours, number,
   name, position and one stat. No face. Zero rights risk.
2. **Illustrated portrait** — a stylised drawing made for us (commissioned,
   or generated in our own style and checked). Real players' likenesses in
   commentary are common, but keep it clearly illustrative, never
   photoreal, and never imply endorsement.

Cards/portraits enter from the side with a short pop and sit beside the
board, never over the action.

## Data graphics

Horizontal bars with the focus team in red and others in grey, a league
average line, the value at the end of the bar, a source and "at time of
writing" line in small chalk text.

## Transitions — clean, few, consistent

| Transition | When |
| --- | --- |
| **Circle wipe** from the focus player | Into a new part / zooming in on one player |
| **Pop-up** (scale 0.9→1 with soft overshoot, 250 ms) | Callouts, player cards, stat pills |
| **Speed push** (fast horizontal slide + slight motion blur, 300 ms) | Next sequence on the same board |
| **Draw-on** | Arrows, lines, triangles |
| Hard cut | Anything that should feel immediate |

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
