# Production

## Pipeline (proposed)

1. **Beat sheet + script** (markdown) — `videos/<slug>/script.md`
2. **Storyboard** (one entry per beat: board state, overlays, card,
   transition, music cue, stat sources) — `videos/<slug>/storyboard.json`
3. **Voice** — recorded by the user, or generated per beat so timing can be
   adjusted line by line.
4. **Animation** — rendered from the storyboard in code (Remotion / React),
   so boards, cards and transitions stay consistent across videos.
5. **Music + mix** — bed, ducking, stings.
6. **Render** — 16:9 master; capsules cut as separate 9:16 compositions, not
   cropped.

## Voice

Preference order:

1. **The user's own voice**, recorded per beat (one or two sentences per
   take, phone ~15 cm from mouth, quiet room, read it like talking to a mate).
2. **A clone of the user's voice**, from clean audio of the user only, with
   their consent. Never clone anyone else.
3. **A designed or library voice** chosen for warmth, not "announcer".

For generated voice: generate per beat, slightly lower stability than the
default for more natural variation, normal speed, and check the model's guide
for supported delivery cues before using any. Listen to every take; re-do
lines that sound read rather than said.

## Final review checklist

Analysis
- [ ] The one question is stated in the first 15 s (2 s for capsules).
- [ ] Every number has source + date in the storyboard; stale-able ones say
      "at time of writing" on screen.
- [ ] No `[STAT NEEDED]` left in the script.
- [ ] The obvious counter and the cost/risk are both covered (long form).

Script
- [ ] Unslop pass done; no phrase from the banned list.
- [ ] Opinion is labelled.
- [ ] Read aloud at pace without stumbling.

Visuals
- [ ] Quicksand everywhere; palette only from the brand table.
- [ ] Every named player is on the board when named.
- [ ] One idea on screen at a time.
- [ ] No copied frames, photos, art, music or brand marks from anywhere.

Audio
- [ ] Voice clear over music at all times; music ducks under narration.
- [ ] Music licence recorded in `videos/<slug>/credits.md`.
