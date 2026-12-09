---
name: ffmpeg-video-assembler
description: Generates .ass word-level karaoke captions, upscales images with sharp, renders the final 1080x1920 MP4 via FFmpeg, and performs visual QA.
---

# FFmpeg Video Assembler

## Purpose
Assemble `voiceover.mp3`, `alignment.json`, `scene_XX.png`, and ambient BGM into a final `out/<NN> - <Title>/<episode_id>.mp4` (`1080x1920`, 30 fps, H.264 + AAC), then visually verify the output before publishing.

## Prerequisites
- **FFmpeg with `libass` support** (`ffmpeg -filters | grep " ass "`). On macOS, Homebrew's default `ffmpeg` bottle may omit `libass`; use `ffmpeg-full` if `ass` is missing.
- `assets/fonts/Montserrat-ExtraBold.ttf`
- `assets/bgm/<ambient_mood>.mp3` (e.g., `dark_tension_drone.mp3`)

## Procedure
1. **Generate & Verify `.ass` Subtitles:**
   ```bash
   npm run generate-ass -- <episode_id>
   ```
   Converts `alignment.json` into 3-word-chunk `.ass` karaoke subtitles (`Montserrat ExtraBold`, 74pt, `MarginV=380`, `#FFFFFF` base, `#FACC15` active word with 108% scale pop).
   - **Proper-Noun & Number Check:** Inspect `captions.ass` to confirm chassis codes, years, driver names, and metrics match `episode.json` and the researcher's glossary.

2. **Render Final MP4 + Audit Report:**
   ```bash
   npm run render -- <episode_id>
   ```
   - Upscales raw `1080x1920` images to `2160x3840` via `sharp`.
   - Allocates scene durations proportionally from narration word counts to match `voiceover.mp3` + 0.8s tail.
   - Scales `zoompan` speed dynamically by act tone (`hook`/`climax` punchier, `ambition`/`engineering`/`legacy` smoother) while keeping zoom >= `1.0` (zero black edges).
   - Writes FFmpeg filter graph to a `-filter_complex_script` file to avoid shell quoting issues.
   - Applies `noise=alls=10:allf=t+u`, `vignette=PI/4`, `ass=captions.ass`, and `sidechaincompress` BGM ducking.
   - Emits `out/<NN> - <Title>/<episode_id>.render-report.json` and a 5-frame preview contact sheet `out/<NN> - <Title>/<episode_id>_preview.jpg`.

3. **Mandatory Visual & Stream Verification:**
   - **Do NOT trust exit code `0` alone.** Open/inspect `out/<NN> - <Title>/<episode_id>_preview.jpg` and verify:
     1. Subtitles are legible, centered above bottom 340px, and not clipped.
     2. No black borders appear during `zoompan` or `pan_left`/`pan_right`.
     3. Key visual subjects stay clear of the bottom caption zone and right UI zone.
   - Verify stream metadata with `ffprobe`:
     ```bash
     ffprobe -v error -show_entries stream=codec_type,codec_name,width,height,r_frame_rate -of default=noprint_wrappers=1 "out/<NN> - <Title>/<episode_id>.mp4"
     ```
     Confirm `1080x1920`, `30/1` fps, valid `h264` video and `aac` audio streams.
