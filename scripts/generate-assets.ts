import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { validateEpisodeFile, type Scene } from './schema';

async function generateVoiceover(episodeDir: string, fullNarration: string) {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  const voiceId = process.env.ELEVENLABS_VOICE_ID;
  if (!apiKey || !voiceId) {
    throw new Error('Missing ELEVENLABS_API_KEY or ELEVENLABS_VOICE_ID in .env');
  }

  const url = `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}/with-timestamps`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'xi-api-key': apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      text: fullNarration,
      model_id: 'eleven_multilingual_v2',
      voice_settings: {
        stability: 0.55,
        similarity_boost: 0.8,
        style: 0.25,
      },
    }),
  });

  if (!res.ok) {
    throw new Error(`ElevenLabs API error (${res.status}): ${await res.text()}`);
  }

  const data = (await res.json()) as {
    audio_base64: string;
    alignment: unknown;
  };

  fs.writeFileSync(path.join(episodeDir, 'voiceover.mp3'), Buffer.from(data.audio_base64, 'base64'));
  fs.writeFileSync(path.join(episodeDir, 'alignment.json'), JSON.stringify(data.alignment, null, 2));
  console.log('✅ Saved voiceover.mp3 and alignment.json');
}

async function generateSceneImageOpenAI(prompt: string, outPath: string) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error('Missing OPENAI_API_KEY in .env');

  const res = await fetch('https://api.openai.com/v1/images/generations', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'gpt-image-1',
      prompt,
      size: '1024x1536',
      n: 1,
    }),
  });

  if (!res.ok) {
    throw new Error(`OpenAI Image API error (${res.status}): ${await res.text()}`);
  }

  const data = (await res.json()) as { data: Array<{ b64_json?: string; url?: string }> };
  const item = data.data[0];
  if (item.b64_json) {
    fs.writeFileSync(outPath, Buffer.from(item.b64_json, 'base64'));
  } else if (item.url) {
    const imgRes = await fetch(item.url);
    fs.writeFileSync(outPath, Buffer.from(await imgRes.arrayBuffer()));
  } else {
    throw new Error('Image API returned neither b64_json nor url');
  }
}

async function generateWithRetry(scene: Scene, episodeDir: string, maxRetries = 2) {
  const sceneNum = String(scene.scene_number).padStart(2, '0');
  const outPath = path.join(episodeDir, `scene_${sceneNum}.png`);

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      await generateSceneImageOpenAI(scene.image_prompt, outPath);
      const stat = fs.statSync(outPath);
      if (stat.size === 0) throw new Error('Generated image is 0 bytes');
      console.log(`✅ Generated scene_${sceneNum}.png (${stat.size} bytes)`);
      return;
    } catch (err) {
      if (attempt === maxRetries) throw err;
      console.warn(`⚠️ Retry ${attempt + 1} for scene_${sceneNum}.png...`);
    }
  }
}

async function run(episodeId: string) {
  const episode = validateEpisodeFile(episodeId);
  const episodeDir = path.resolve('assets/episodes', episodeId);
  const fullNarration = episode.scenes.map((s) => s.narration.trim()).join(' ');

  await Promise.all([
    generateVoiceover(episodeDir, fullNarration),
    ...episode.scenes.map((scene) => generateWithRetry(scene, episodeDir)),
  ]);

  console.log(`🎉 All assets generated for '${episodeId}'`);
}

if (require.main === module) {
  const episodeId = process.argv[2];
  if (!episodeId) {
    console.error('Usage: tsx scripts/generate-assets.ts <episode_id>');
    process.exit(1);
  }
  run(episodeId).catch((err) => {
    console.error('❌ Asset generation failed:', err);
    process.exit(1);
  });
}
