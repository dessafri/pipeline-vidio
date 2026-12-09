---
name: story-json-architect
description: Converts verified automotive research into a validated episode.json following the 5-act structure, word-count limits, and visual style anchors.
---

# Story JSON Architect

## Purpose
Transform verified facts from `automotive-researcher` into `assets/episodes/<episode_id>/episode.json`, strictly adhering to `.agent/rules/channel-bible.md` and `scripts/schema.ts`.

## Constraints
1. **5-Act Structure & Tone (14–16 scenes total):**
   - `hook` (0:00–0:04, 1–2 scenes, energetic): Open with the shocking outcome or physical anomaly. Never use *"In this video"*, *"Welcome back"*, *"Today we are looking at"*, or *"Let's dive in"*.
   - `ambition` (0:04–0:15, 3 scenes, calm/cinematic): Introduce the machine, era, and engineering goal.
   - `engineering` (0:15–0:35, 5–6 scenes, analytical/dramatic): Break down internal mechanics, physics, or hidden design flaw. **Mandatory Blueprint Rule:** Any scene dissecting an engine or car part (airflow, suspension, rotor, turbo, steering, chassis internals) MUST use `visual_style: "cutaway"` with a technical blueprint aesthetic.
   - `climax` (0:35–0:50, 3–4 scenes, energetic/intense): The defining moment on track, wind tunnel, or test run.
   - `legacy` (0:50–0:60, 1–2 scenes, dramatic/reflective): Permanent impact on regulations, safety, or modern tech.
2. **Word Count & Pacing:** Strictly **135 – 155 words** total across all `scenes[].narration` (~54–62 seconds at 150 WPM). Keep each scene's narration concise (~8–12 words) so visual cuts land every 3.5–4.2 seconds.
3. **Anti-Repetition & Narrative Variety:**
   - Do not start two consecutive scenes with the same word or phrasing pattern.
   - Alternate `camera_motion` (`zoom_in`, `pan_right`, `zoom_out`, `pan_left`) so no two adjacent scenes share the same motion.
   - Keep `sfx_cue` varied and tied to physical action (e.g., `v8_flyby`, `wind_tunnel_roar`, `metal_stress`, `camera_shutter`).
4. **Dual Visual Style Anchors & Blueprint Rule:**
   - **Blueprint Rule:** Whenever a scene's narration or visual focus dissects an engine or mechanical part of the car, **always** set `visual_style: "cutaway"` and describe the exposed mechanical/blueprint schematic view in `image_prompt`.
   - Append the exact anchor to every `image_prompt`:
     - `documentary`: `Shot on 35mm Kodak Vision3 500T film, vintage motorsport documentary photography, moody overcast natural lighting, subtle film grain, authentic mechanical textures, shallow depth of field, high contrast, cinematic color grading, vertical 9:16 composition, no text, no watermarks.`
     - `cutaway` (Blueprint): `Dark studio technical cutaway illustration, glowing cyan and amber wireframe schematics over dark matte carbon and steel engine components, dramatic rim lighting, engineering blueprint aesthetic, ultra-detailed mechanical parts, vertical 9:16 composition, no text labels.`
5. **Safe-Zone Framing:** Describe subjects centered between 25%–70% vertical height; leave bottom 340px and right 160px uncluttered.

## Validation
After writing `assets/episodes/<episode_id>/episode.json`, run:
```bash
npm run validate -- <episode_id>
```
Fix any schema, word-count, or style-anchor errors before proceeding.
