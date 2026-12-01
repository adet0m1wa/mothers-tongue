# Mother's Tongue

A Nigerian language-learning concept, built as a website hero. Pick Yorùbá, Hausa or Igbo and the words, map, music and a tutor who speaks the line back to you all change to that culture.

**Live:** https://mothers-tongue.vercel.app

## What is in this repo

The front-end code only: Vite, React, TypeScript, `motion` and the Rive React runtime. It shows how the page is wired, including:

- the Rive tutors (eyes that follow the selected line, mouth shapes timed to each recording): `src/Character.tsx`, `src/visemes.ts`
- the line-by-line voice playback and highlighting: `src/useVoice.ts`, `src/useThreeLines.ts`
- the text-to-icon transition between languages: `src/Scramble.tsx`, `src/icons.tsx`, `src/glyphs.ts`
- the per-language map and music: `src/MapStage.tsx`, `src/useMusic.ts`

## What is not in this repo

The Rive files, the illustrations and maps, the voice recordings and the music are left out on purpose, so the project will not run from a clone. The live site above is the working version.

## Credits

Voices by YarnGPT. Font: Ojuju by Chisaokwu Joboson. Music and instrument sounds from the YouTube channels credited in the case study, and "One Love" by Onyeka Onwenu (instrumental, as a non-commercial tribute).

## Licence

All rights reserved. See `LICENSE`.
