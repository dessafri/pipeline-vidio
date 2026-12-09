# Channel Bible: Automotive & Mechanical Engineering Chronicles

## 1. Identity & Positioning
- **Niche:** Investigative documentary storytelling uncovering banned motorsport technologies, fatal engineering flaws, extreme physics failures, and experimental machines.
- **Format:** Vertical short-form (`1080x1920`, 9:16), 52–62 seconds, 30 fps.
- **Language & Market:** 100% English targeting Tier-1 markets (US, UK, Canada, Australia, Germany).

## 2. Originality & Anti-Reused Content Rules
- **Zero third-party broadcast or movie clips.** Every visual must be 100% original AI-generated imagery with dynamic camera motion (`zoompan`), film grain, vignette, and custom audio mix.
- **Active Visual Pacing:** Cut every **3.5 – 4.2 seconds** (14–16 unique scenes per episode).
- **Mandatory AI Disclosure:** Always enable AI-generated content flags during upload (`is_aigc = true` on TikTok, AI Info on Facebook Reels, altered/synthetic content declaration on YouTube).

## 3. Anti-AI-Slop & Production Discipline
- **Generic Scripts, Per-Episode Data:** Never hardcode episode titles, timestamps, narrations, or colors inside `scripts/`. All episode-specific data lives in `assets/episodes/<episode_id>/episode.json`.
- **Variation Required, Repetition Forbidden:** Never repeat the same `camera_motion` on consecutive scenes. Vary visual composition, act pacing, and `sfx_cue` across the episode.
- **Proper Nouns & Numbers Verification:** Never guess driver names, chassis codes, governing bodies, or performance metrics. Cross-check technical terms and numbers in `captions.ass` against verified research before rendering.
- **Visual Verification Gate:** A zero exit code from FFmpeg is **not** proof of quality. Always inspect extracted preview frames (`out/<NN> - <Title>/<episode_id>_preview.jpg`) for readability, safe-zone clearance, and absence of black zoom edges before publishing.
- **Output Folder Naming Rule:** Every rendered episode MUST be saved inside a numbered folder under `out/` matching its sequence order and title: `out/<NN> - <Title>/` (e.g., `out/01 - The Race Car That Literally Flew at Le Mans/`), containing `<episode_id>.mp4`, `<episode_id>_preview.jpg`, and `<episode_id>.render-report.json`.

## 4. Editorial & Script Constraints
- **Word Count:** Strictly **135 – 155 words** total across all scenes (~150 WPM documentary pace = 54–62s).
- **Scene Count:** Strictly **14 – 16 scenes** per episode.
- **5-Act Structure & Tone:**
  1. **Act 1 (`hook`, 0:00–0:04, 1–2 scenes, energetic):** Start at the shocking outcome or physical anomaly.
  2. **Act 2 (`ambition`, 0:04–0:15, 3 scenes, calm/cinematic):** Introduce the machine, era, and engineering goal.
  3. **Act 3 (`engineering`, 0:15–0:35, 5–6 scenes, analytical/dramatic):** Break down internal mechanics, physics, or hidden design flaw.
  4. **Act 4 (`climax`, 0:35–0:50, 3–4 scenes, energetic/intense):** The defining moment on track, wind tunnel, or test run.
  5. **Act 5 (`legacy`, 0:50–0:60, 1–2 scenes, dramatic/reflective):** Permanent impact on regulations, safety, or modern tech.
- **Forbidden Clichés:** Never open with *"In this video"*, *"Welcome back"*, *"Today we are looking at"*, or *"Let's dive in"*.

## 5. Dual Visual Style Anchors & Blueprint Rule
- **Mandatory Blueprint Rule:** Whenever a scene dissects, explains, or zooms into an engine, drivetrain, turbo/rotor, aerodynamics/airflow, suspension, steering, or any internal car part (especially in Act 3 `engineering`), it **MUST** use `visual_style: "cutaway"` with the technical **blueprint** theme below. Never use `documentary` for internal mechanical breakdowns.

Every `image_prompt` MUST end with the exact anchor matching its `visual_style`:
- **`documentary`:** `Shot on 35mm Kodak Vision3 500T film, vintage motorsport documentary photography, moody overcast natural lighting, subtle film grain, authentic mechanical textures, shallow depth of field, high contrast, cinematic color grading, vertical 9:16 composition, no text, no watermarks.`
- **`cutaway` (Blueprint Theme):** `Dark studio technical cutaway illustration, glowing cyan and amber wireframe schematics over dark matte carbon and steel engine components, dramatic rim lighting, engineering blueprint aesthetic, ultra-detailed mechanical parts, vertical 9:16 composition, no text labels.`

## 6. Safe-Zone & Framing
- Keep focal subjects centered vertically between **25% and 70%** screen height.
- Leave the bottom **340px** clear for `.ass` karaoke captions (`MarginV=380`) and platform UI.
- Leave the right **160px** clear for platform interaction buttons.
- Camera `zoompan` scale must never drop below `1.0` (cover) so black edges never appear.
