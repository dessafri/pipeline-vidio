import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { execSync } from 'child_process';
import { getEpisodeOutputDir } from './schema';

interface Scene {
  scene_number: number;
  act?: 'hook' | 'ambition' | 'engineering' | 'climax' | 'legacy';
  narration: string;
  camera_motion: 'zoom_in' | 'zoom_out' | 'pan_left' | 'pan_right';
  sfx_cue?: string;
}

interface EpisodeData {
  episode_id: string;
  episode_number?: number;
  title: string;
  ambient_mood: string;
  scenes: Scene[];
}

function getAudioDuration(filePath: string): number {
  const out = execSync(
    `ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${filePath}"`
  )
    .toString()
    .trim();
  return parseFloat(out);
}

function getZoompanFilter(
  motion: Scene['camera_motion'],
  frames: number,
  act: Scene['act'] = 'engineering'
): string {
  const isEnergetic = act === 'hook' || act === 'climax';
  const zoomStep = isEnergetic ? 0.001 : 0.0007;
  const maxZoom = isEnergetic ? 1.14 : 1.10;

  switch (motion) {
    case 'zoom_in':
      return `zoompan=z='min(zoom+${zoomStep},${maxZoom})':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=1080x1920:fps=30`;
    case 'zoom_out':
      return `zoompan=z='if(lte(zoom,1.0),${maxZoom},max(1.0,zoom-${zoomStep}))':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=1080x1920:fps=30`;
    case 'pan_right':
      return `zoompan=z=${maxZoom}:x='(iw-iw/zoom)*(on/${frames})':y='ih/2-(ih/zoom/2)':d=${frames}:s=1080x1920:fps=30`;
    case 'pan_left':
      return `zoompan=z=${maxZoom}:x='(iw-iw/zoom)*(1-on/${frames})':y='ih/2-(ih/zoom/2)':d=${frames}:s=1080x1920:fps=30`;
  }
}

async function generatePreviewContactSheet(
  videoPath: string,
  totalDuration: number,
  tempDir: string,
  outPreviewPath: string
) {
  const sampleFractions = [0.05, 0.2, 0.45, 0.72, 0.92];
  const thumbW = 270;
  const thumbH = 480;
  const frameBuffers: Buffer[] = [];

  for (let i = 0; i < sampleFractions.length; i++) {
    const ts = Math.max(0.2, totalDuration * sampleFractions[i]);
    const framePath = path.join(tempDir, `preview_${i}.png`);
    execSync(
      `ffmpeg -y -ss ${ts.toFixed(2)} -i "${videoPath}" -frames:v 1 -q:v 2 "${framePath}"`,
      { stdio: 'ignore' }
    );
    const resized = await sharp(framePath).resize(thumbW, thumbH).png().toBuffer();
    frameBuffers.push(resized);
  }

  await sharp({
    create: {
      width: thumbW * frameBuffers.length,
      height: thumbH,
      channels: 3,
      background: { r: 12, g: 10, b: 29 },
    },
  })
    .composite(
      frameBuffers.map((buf, idx) => ({
        input: buf,
        left: idx * thumbW,
        top: 0,
      }))
    )
    .jpeg({ quality: 88 })
    .toFile(outPreviewPath);
}

export async function renderEpisode(episodeId: string) {
  const episodeDir = path.resolve('assets/episodes', episodeId);
  const tempDir = path.join(episodeDir, 'temp_upscaled');
  fs.mkdirSync(tempDir, { recursive: true });
  fs.mkdirSync(path.resolve('out'), { recursive: true });

  const episode: EpisodeData = JSON.parse(
    fs.readFileSync(path.join(episodeDir, 'episode.json'), 'utf-8')
  );
  const outDir = getEpisodeOutputDir(episodeId, episode.title || episodeId, episode.episode_number);
  fs.mkdirSync(outDir, { recursive: true });

  const voPath = path.join(episodeDir, 'voiceover.mp3');
  const bgmPath = path.resolve('assets/bgm', `${episode.ambient_mood || 'dark_tension_drone'}.mp3`);
  const assPath = path.join(episodeDir, 'captions.ass').replace(/\\/g, '/').replace(/:/g, '\\:');
  const fontsDir = path.resolve('assets/fonts').replace(/\\/g, '/').replace(/:/g, '\\:');

  if (!fs.existsSync(voPath)) throw new Error(`Missing voiceover: ${voPath}`);
  if (!fs.existsSync(bgmPath)) throw new Error(`Missing BGM track: ${bgmPath}`);

  const totalDuration = getAudioDuration(voPath) + 0.8;
  const totalWords = episode.scenes.reduce((acc, s) => acc + s.narration.trim().split(/\s+/).length, 0);

  const inputs: string[] = [];
  const filterChains: string[] = [];
  const concatInputs: string[] = [];
  const sceneReport: Array<{
    scene_number: number;
    act: string;
    duration_sec: number;
    frames: number;
    camera_motion: string;
  }> = [];

  for (let i = 0; i < episode.scenes.length; i++) {
    const scene = episode.scenes[i];
    const sceneNum = String(scene.scene_number).padStart(2, '0');
    const rawImg = path.join(episodeDir, `scene_${sceneNum}.png`);
    const upscaledImg = path.join(tempDir, `scene_${sceneNum}.png`);

    await sharp(rawImg).resize(2160, 3840, { fit: 'cover' }).toFile(upscaledImg);

    const wordCount = scene.narration.trim().split(/\s+/).length;
    const sceneDuration = (wordCount / totalWords) * totalDuration;
    const frames = Math.max(30, Math.round(sceneDuration * 30));

    inputs.push(`-loop 1 -t ${sceneDuration.toFixed(3)} -i "${upscaledImg}"`);
    const zp = getZoompanFilter(scene.camera_motion, frames, scene.act);
    filterChains.push(`[${i}:v]${zp},setsar=1[v${i}]`);
    concatInputs.push(`[v${i}]`);

    sceneReport.push({
      scene_number: scene.scene_number,
      act: scene.act ?? 'unknown',
      duration_sec: Number(sceneDuration.toFixed(3)),
      frames,
      camera_motion: scene.camera_motion,
    });
  }

  const voIndex = episode.scenes.length;
  const bgmIndex = episode.scenes.length + 1;
  inputs.push(`-i "${voPath}"`);
  inputs.push(`-stream_loop -1 -i "${bgmPath}"`);

  filterChains.push(
    `${concatInputs.join('')}concat=n=${episode.scenes.length}:v=1:a=0,noise=alls=10:allf=t+u,vignette=PI/4,ass='${assPath}':fontsdir='${fontsDir}'[outv]`
  );

  filterChains.push(
    `[${bgmIndex}:a]volume=0.22[bgm];` +
      `[${voIndex}:a]asplit=2[vo_sc][vo_mix];` +
      `[bgm][vo_sc]sidechaincompress=threshold=0.02:ratio=6:attack=50:release=300[bgm_ducked];` +
      `[vo_mix][bgm_ducked]amix=inputs=2:duration=first:dropout_transition=2[outa]`
  );

  const filterScriptPath = path.join(tempDir, 'filter_complex.txt');
  fs.writeFileSync(filterScriptPath, filterChains.join(';\n'), 'utf-8');

  const outputPath = path.join(outDir, `${episodeId}.mp4`);
  const cmd = [
    'ffmpeg -y',
    inputs.join(' '),
    `-filter_complex_script "${filterScriptPath}"`,
    '-map "[outv]" -map "[outa]"',
    '-c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p',
    '-c:a aac -b:a 192k',
    `-t ${totalDuration.toFixed(3)}`,
    `"${outputPath}"`,
  ].join(' ');

  execSync(cmd, { stdio: 'inherit' });

  const previewPath = path.join(outDir, `${episodeId}_preview.jpg`);
  await generatePreviewContactSheet(outputPath, totalDuration, tempDir, previewPath);

  const reportPath = path.join(outDir, `${episodeId}.render-report.json`);
  fs.writeFileSync(
    reportPath,
    JSON.stringify(
      {
        episode_id: episodeId,
        total_duration_sec: Number(totalDuration.toFixed(3)),
        scene_count: episode.scenes.length,
        total_words: totalWords,
        preview_contact_sheet: previewPath,
        scenes: sceneReport,
      },
      null,
      2
    ),
    'utf-8'
  );

  fs.rmSync(tempDir, { recursive: true, force: true });
  console.log(`✅ Rendered ${outputPath}`);
  console.log(`🖼️ Preview contact sheet: ${previewPath}`);
  console.log(`📊 Render report: ${reportPath}`);
}

if (require.main === module) {
  const episodeId = process.argv[2];
  if (!episodeId) {
    console.error('Usage: tsx scripts/render-episode.ts <episode_id>');
    process.exit(1);
  }
  renderEpisode(episodeId).catch((err) => {
    console.error('❌ Render failed:', err);
    process.exit(1);
  });
}
