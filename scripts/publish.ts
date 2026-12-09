import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { getEpisodeOutputDir, validateEpisodeFile } from './schema';

function verifyVideo(videoPath: string) {
  if (!fs.existsSync(videoPath)) {
    throw new Error(`Rendered video not found: ${videoPath}`);
  }
  const probe = execSync(
    `ffprobe -v error -show_entries stream=codec_type,width,height -of json "${videoPath}"`
  ).toString();
  const parsed = JSON.parse(probe) as {
    streams: Array<{ codec_type: string; width?: number; height?: number }>;
  };
  const videoStream = parsed.streams.find((s) => s.codec_type === 'video');
  const audioStream = parsed.streams.find((s) => s.codec_type === 'audio');
  if (!videoStream || videoStream.width !== 1080 || videoStream.height !== 1920) {
    throw new Error(`Invalid video dimensions: ${JSON.stringify(videoStream)}`);
  }
  if (!audioStream) {
    throw new Error('Missing audio stream in rendered video');
  }
}

async function publishToTikTok(videoPath: string, caption: string) {
  const token = process.env.TIKTOK_ACCESS_TOKEN;
  if (!token) {
    console.warn('⏭️ Skipping TikTok: TIKTOK_ACCESS_TOKEN not set');
    return;
  }

  const stat = fs.statSync(videoPath);
  const initRes = await fetch('https://open.tiktokapis.com/v2/post/publish/video/init/', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json; charset=UTF-8',
    },
    body: JSON.stringify({
      post_info: {
        title: caption.slice(0, 150),
        privacy_level: 'PUBLIC_TO_EVERYONE',
        is_aigc: true,
      },
      source_info: {
        source: 'FILE_UPLOAD',
        video_size: stat.size,
        chunk_size: stat.size,
        total_chunk_count: 1,
      },
    }),
  });

  if (!initRes.ok) {
    throw new Error(`TikTok init failed (${initRes.status}): ${await initRes.text()}`);
  }
  const initData = (await initRes.json()) as { data?: { upload_url?: string } };
  const uploadUrl = initData.data?.upload_url;
  if (!uploadUrl) throw new Error('TikTok did not return upload_url');

  const videoBuffer = fs.readFileSync(videoPath);
  const putRes = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': 'video/mp4',
      'Content-Range': `bytes 0-${stat.size - 1}/${stat.size}`,
    },
    body: videoBuffer,
  });

  if (!putRes.ok) {
    throw new Error(`TikTok upload failed (${putRes.status}): ${await putRes.text()}`);
  }
  console.log('✅ Published to TikTok (is_aigc: true)');
}

async function publishToFacebookReels(videoPath: string, caption: string) {
  const pageId = process.env.META_PAGE_ID;
  const token = process.env.META_PAGE_ACCESS_TOKEN;
  if (!pageId || !token) {
    console.warn('⏭️ Skipping Facebook Reels: META_PAGE_ID or META_PAGE_ACCESS_TOKEN not set');
    return;
  }

  const startRes = await fetch(
    `https://graph.facebook.com/v21.0/${pageId}/video_reels?upload_phase=start&access_token=${encodeURIComponent(token)}`,
    { method: 'POST' }
  );
  if (!startRes.ok) {
    throw new Error(`Meta Reels start failed (${startRes.status}): ${await startRes.text()}`);
  }
  const { video_id, upload_url } = (await startRes.json()) as { video_id: string; upload_url: string };

  const videoBuffer = fs.readFileSync(videoPath);
  const uploadRes = await fetch(upload_url, {
    method: 'POST',
    headers: {
      Authorization: `OAuth ${token}`,
      offset: '0',
      file_size: String(videoBuffer.length),
    },
    body: videoBuffer,
  });
  if (!uploadRes.ok) {
    throw new Error(`Meta Reels upload failed (${uploadRes.status}): ${await uploadRes.text()}`);
  }

  const finishParams = new URLSearchParams({
    access_token: token,
    video_id,
    upload_phase: 'finish',
    video_state: 'PUBLISHED',
    description: caption,
    is_ai_generated: 'true',
  });
  const finishRes = await fetch(`https://graph.facebook.com/v21.0/${pageId}/video_reels?${finishParams.toString()}`, {
    method: 'POST',
  });
  if (!finishRes.ok) {
    throw new Error(`Meta Reels finish failed (${finishRes.status}): ${await finishRes.text()}`);
  }
  console.log('✅ Published to Facebook Reels (AI disclosure enabled)');
}

async function publishToYouTubeShorts(videoPath: string, title: string, caption: string) {
  const clientId = process.env.YOUTUBE_CLIENT_ID;
  const clientSecret = process.env.YOUTUBE_CLIENT_SECRET;
  const refreshToken = process.env.YOUTUBE_REFRESH_TOKEN;
  if (!clientId || !clientSecret || !refreshToken) {
    console.warn('⏭️ Skipping YouTube Shorts: YOUTUBE_* credentials not set');
    return;
  }

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });
  if (!tokenRes.ok) {
    throw new Error(`YouTube OAuth refresh failed (${tokenRes.status}): ${await tokenRes.text()}`);
  }
  const { access_token } = (await tokenRes.json()) as { access_token: string };

  const metadata = {
    snippet: {
      title: title.slice(0, 100),
      description: `${caption}\n\n#Shorts`,
      categoryId: '2', // Autos & Vehicles
    },
    status: {
      privacyStatus: 'public',
      selfDeclaredMadeForKids: false,
      containsSyntheticMedia: true,
    },
  };

  const initRes = await fetch(
    'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${access_token}`,
        'Content-Type': 'application/json; charset=UTF-8',
      },
      body: JSON.stringify(metadata),
    }
  );
  if (!initRes.ok) {
    throw new Error(`YouTube upload init failed (${initRes.status}): ${await initRes.text()}`);
  }
  const uploadUrl = initRes.headers.get('location');
  if (!uploadUrl) throw new Error('YouTube did not return resumable upload location');

  const videoBuffer = fs.readFileSync(videoPath);
  const putRes = await fetch(uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': 'video/mp4' },
    body: videoBuffer,
  });
  if (!putRes.ok) {
    throw new Error(`YouTube upload failed (${putRes.status}): ${await putRes.text()}`);
  }
  console.log('✅ Published to YouTube Shorts (containsSyntheticMedia: true)');
}

async function run(episodeId: string) {
  const episode = validateEpisodeFile(episodeId);
  const outDir = getEpisodeOutputDir(episodeId, episode.title, episode.episode_number);
  const videoPath = path.join(outDir, `${episodeId}.mp4`);
  verifyVideo(videoPath);

  await publishToTikTok(videoPath, episode.caption);
  await publishToFacebookReels(videoPath, episode.caption);
  await publishToYouTubeShorts(videoPath, episode.title, episode.caption);
}

if (require.main === module) {
  const episodeId = process.argv[2];
  if (!episodeId) {
    console.error('Usage: tsx scripts/publish.ts <episode_id>');
    process.exit(1);
  }
  run(episodeId).catch((err) => {
    console.error('❌ Publish failed:', err);
    process.exit(1);
  });
}
