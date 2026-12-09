---
name: asset-pipeline-runner
description: Generates ElevenLabs voiceover + alignment.json and parallel scene images for an episode, verifying file integrity.
---

# Asset Pipeline Runner

## Purpose
Generate all raw audio and visual assets for `assets/episodes/<episode_id>/` from a validated `episode.json`.

## Procedure
1. **Verify Environment:** Ensure `.env` contains `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID`, and the configured Image API key (`OPENAI_API_KEY` or `FAL_KEY`).
2. **Run Asset Generator:**
   ```bash
   npm run generate-assets -- <episode_id>
   ```
   This script:
   - Concatenates `scenes[].narration` and calls ElevenLabs `/v1/text-to-speech/{voice_id}/with-timestamps` to save `voiceover.mp3` and `alignment.json`.
   - Calls the configured Image Generation API (`1080x1920` / 9:16 vertical) in parallel for all `scenes[]`, saving `scene_01.png` ... `scene_16.png`.
   - Verifies non-zero file size and valid image headers, automatically retrying failed generations.
3. **Verify Outputs:** Confirm `voiceover.mp3`, `alignment.json`, and all `scene_XX.png` files exist in `assets/episodes/<episode_id>/`.
