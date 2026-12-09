---
name: social-multi-publisher
description: Publishes rendered 1080x1920 MP4s to TikTok, Facebook Reels, and YouTube Shorts with mandatory AI-generated content flags.
---

# Social Multi-Publisher

## Purpose
Upload `out/<NN> - <Title>/<episode_id>.mp4` to **TikTok**, **Facebook Reels**, and **YouTube Shorts** with Tier-1 targeting, focused hashtags, and mandatory AI-content disclosure flags.

## Pre-Flight Checks
1. Confirm `out/<NN> - <Title>/<episode_id>.mp4` exists, is watermark-free, and passes `ffprobe` (`1080x1920`, 52–62s).
2. Confirm `episode.json` `caption` uses 3–4 focused hashtags (`#engineering`, `#motorsport`, `#automotive`, `#history`).
3. Prefer scheduling/publishing during Tier-1 prime time (`19:00–03:00 WIB`).

## Procedure
Run:
```bash
npm run publish -- <episode_id>
```
This script:
- **TikTok Content Posting API:** Uploads video with `is_aigc: true`.
- **Meta Graph API (Facebook Reels):** Uploads reel with AI-generated content disclosure parameter enabled.
- **YouTube Data API v3:** Uploads Short (`#Shorts` in description/metadata) with `containsSyntheticMedia: true` status flag.
