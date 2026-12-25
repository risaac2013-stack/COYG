# Credits

- **Voice:** Romain Isaac, the user's own ElevenLabs voice clone (eleven_multilingual_v2), cleaned with nara_wpe dereverb and an ffmpeg EQ/gate/compressor chain (`audio/clean.sh`).
- **Music:** "Precision Drive", a track supplied by the user (rights held by the user), used at −27 dB under the voice.
- **Sound effects:** all synthesised in ffmpeg for The Gunners Fuse (`audio/sfx.sh`); whoosh, freeze, pop and stamp are shared with the Eze capsule. No samples.
- **3D:** stadium, pitch, players, ball, nets and telestration built in code with three.js 0.186, rendered with Remotion 4 (cinetic kit). No match footage, no press photos, no club crests, no third-party artwork.
- **Player bodies:** MakeHuman / MPFB2 base mesh, morph targets, skins, eyes, brows, lashes, hair proxies and game-engine rig (CC0 assets), taken from the HumanGenWeb repository (MIT code, CC0 data). Bodies are morphed, fitted and dressed in code (`tools/humans/bake.mjs`, `src/films/main/engine/human.ts`); kits, boots and gloves are generated, not textured from any club kit.
- **Motion:** CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu; free for any use, created with funding from NSF EIA-0196217), BVH conversion by Bruce Hahne, mirrored by una-dinosauria/cmu-mocap. Clips used: 82_08, 77_03, 07_01, 16_36, 09_09, 127_06, 10_01, 10_02, 10_03, 10_05, 10_06, 11_01, 16_01, 13_11. Retargeted in code (`tools/humans/mocap.mjs`, `src/films/main/engine/anim.ts`).
- **Font:** Quicksand (SIL Open Font License, via @fontsource).
- **Logo and emblem:** The Gunners Fuse, generated for the channel (ElevenLabs image models), background removed.
- **Facts:** arsenal.com, arseblog, ESPN, manutd.com, goal.com, tribuna, TSN, 101greatgoals, getgreece, The N5 Insight (see `script.md`). The move's positions are a reconstruction and are approximate.
- **Inspiration:** a tactical reel shared by the user was watched as a reference for pacing and format only; none of its footage, script or graphics is reused.
