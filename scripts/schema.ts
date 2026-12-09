import fs from 'fs';
import path from 'path';
import { z } from 'zod';

export const STYLE_ANCHORS = {
  documentary:
    'Shot on 35mm Kodak Vision3 500T film, vintage motorsport documentary photography, moody overcast natural lighting, subtle film grain, authentic mechanical textures, shallow depth of field, high contrast, cinematic color grading, vertical 9:16 composition, no text, no watermarks.',
  cutaway:
    'Dark studio technical cutaway illustration, glowing cyan and amber wireframe schematics over dark matte carbon and steel engine components, dramatic rim lighting, engineering blueprint aesthetic, ultra-detailed mechanical parts, vertical 9:16 composition, no text labels.',
} as const;

const FORBIDDEN_OPENINGS = [
  /^in this video\b/i,
  /^welcome back\b/i,
  /^today we are looking at\b/i,
  /^let's dive in\b/i,
];

export const SceneSchema = z
  .object({
    scene_number: z.number().int().positive(),
    act: z.enum(['hook', 'ambition', 'engineering', 'climax', 'legacy']),
    narration: z.string().min(1),
    visual_style: z.enum(['documentary', 'cutaway']),
    image_prompt: z.string().min(1),
    camera_motion: z.enum(['zoom_in', 'zoom_out', 'pan_left', 'pan_right']),
    sfx_cue: z.string().optional(),
  })
  .superRefine((scene, ctx) => {
    const expectedAnchor = STYLE_ANCHORS[scene.visual_style];
    if (!scene.image_prompt.includes(expectedAnchor)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['image_prompt'],
        message: `Scene ${scene.scene_number} image_prompt must include the exact '${scene.visual_style}' style anchor.`,
      });
    }
  });

export const EpisodeSchema = z
  .object({
    episode_id: z.string().regex(/^[a-z0-9_]+$/, 'episode_id must be lowercase alphanumeric with underscores'),
    episode_number: z.number().int().positive().optional(),
    title: z.string().min(5).max(120),
    caption: z.string().min(10).max(500),
    ambient_mood: z.string().min(1).default('dark_tension_drone'),
    scenes: z.array(SceneSchema).min(14, 'Minimum 14 scenes required').max(16, 'Maximum 16 scenes allowed'),
  })
  .superRefine((episode, ctx) => {
    // Validate sequential scene numbers
    episode.scenes.forEach((s, idx) => {
      if (s.scene_number !== idx + 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['scenes', idx, 'scene_number'],
          message: `Expected scene_number ${idx + 1}, got ${s.scene_number}`,
        });
      }
      if (idx > 0 && s.camera_motion === episode.scenes[idx - 1].camera_motion) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['scenes', idx, 'camera_motion'],
          message: `Scene ${s.scene_number} repeats camera_motion '${s.camera_motion}' from previous scene`,
        });
      }
    });

    // Validate forbidden cliché openings on scene 1
    const firstNarration = episode.scenes[0]?.narration.trim() ?? '';
    for (const pattern of FORBIDDEN_OPENINGS) {
      if (pattern.test(firstNarration)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['scenes', 0, 'narration'],
          message: `Hook narration uses forbidden cliché opening matching ${pattern}`,
        });
      }
    }

    // Validate total word count (135 - 155 words)
    const totalWords = episode.scenes.reduce((sum, s) => {
      const words = s.narration.trim().split(/\s+/).filter(Boolean);
      return sum + words.length;
    }, 0);

    if (totalWords < 135 || totalWords > 155) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['scenes'],
        message: `Total narration word count is ${totalWords}; must be strictly between 135 and 155 words.`,
      });
    }
  });

export type Episode = z.infer<typeof EpisodeSchema>;
export type Scene = z.infer<typeof SceneSchema>;

export function getEpisodeOutputDir(episodeId: string, title: string, episodeNumber?: number): string {
  let seqNum = episodeNumber;

  if (!seqNum && fs.existsSync(path.resolve('backlog.json'))) {
    try {
      const backlog = JSON.parse(fs.readFileSync(path.resolve('backlog.json'), 'utf-8')) as Array<{
        episode_id?: string;
      }>;
      const idx = backlog.findIndex((item) => item.episode_id === episodeId);
      if (idx !== -1) seqNum = idx + 1;
    } catch {
      // Ignore malformed backlog.json and fall back to episode_id parsing
    }
  }

  if (!seqNum) {
    const match = episodeId.match(/(\d+)/);
    seqNum = match ? parseInt(match[1], 10) : 1;
  }

  const nn = String(seqNum).padStart(2, '0');
  const safeTitle = title
    .replace(/[\/\\:*?"<>|]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  return path.resolve('out', `${nn} - ${safeTitle}`);
}

export function validateEpisodeFile(episodeId: string): Episode {
  const filePath = path.resolve('assets/episodes', episodeId, 'episode.json');
  if (!fs.existsSync(filePath)) {
    throw new Error(`Episode file not found: ${filePath}`);
  }
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  return EpisodeSchema.parse(raw);
}

if (require.main === module) {
  const episodeId = process.argv[2];
  if (!episodeId) {
    console.error('Usage: tsx scripts/schema.ts <episode_id>');
    process.exit(1);
  }
  try {
    const ep = validateEpisodeFile(episodeId);
    const totalWords = ep.scenes.reduce((sum, s) => sum + s.narration.trim().split(/\s+/).filter(Boolean).length, 0);
    console.log(`✅ Valid episode.json for '${ep.episode_id}' (${ep.scenes.length} scenes, ${totalWords} words)`);
  } catch (err) {
    console.error('❌ Validation failed:', err);
    process.exit(1);
  }
}
