import fs from 'fs';
import path from 'path';

interface ElevenLabsAlignment {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
}

interface WordTimestamp {
  word: string;
  start: number;
  end: number;
}

function formatAssTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const cs = Math.floor((seconds % 1) * 100);
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function extractWords(alignment: ElevenLabsAlignment): WordTimestamp[] {
  const words: WordTimestamp[] = [];
  let currentWord = '';
  let wordStart = -1;
  let wordEnd = 0;

  alignment.characters.forEach((char, i) => {
    const start = alignment.character_start_times_seconds[i];
    const end = alignment.character_end_times_seconds[i];

    if (char.trim() === '') {
      if (currentWord.length > 0) {
        words.push({ word: currentWord, start: wordStart, end: wordEnd });
        currentWord = '';
        wordStart = -1;
      }
    } else {
      if (wordStart === -1) wordStart = start;
      currentWord += char;
      wordEnd = end;
    }
  });

  if (currentWord.length > 0) {
    words.push({ word: currentWord, start: wordStart, end: wordEnd });
  }
  return words;
}

export function generateAssSubtitle(episodeDir: string) {
  const alignment: ElevenLabsAlignment = JSON.parse(
    fs.readFileSync(path.join(episodeDir, 'alignment.json'), 'utf-8')
  );
  const words = extractWords(alignment);

  const header = `[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Montserrat ExtraBold,74,&H00FFFFFF,&H0015CCFA,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,5,3,2,80,80,380,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;

  const events: string[] = [];
  const CHUNK_SIZE = 3;

  for (let i = 0; i < words.length; i += CHUNK_SIZE) {
    const chunk = words.slice(i, i + CHUNK_SIZE);
    const chunkStart = chunk[0].start;
    const chunkEnd = i + CHUNK_SIZE < words.length ? words[i + CHUNK_SIZE].start : chunk[chunk.length - 1].end + 0.2;

    chunk.forEach((activeWord, idx) => {
      const segStart = idx === 0 ? chunkStart : activeWord.start;
      const segEnd = idx === chunk.length - 1 ? chunkEnd : chunk[idx + 1].start;

      const styledText = chunk
        .map((w, wIdx) => {
          const upper = w.word.toUpperCase();
          return wIdx === idx
            ? `{\\c&H0015CCFA&\\fscx108\\fscy108}${upper}{\\c&H00FFFFFF&\\fscx100\\fscy100}`
            : upper;
        })
        .join(' ');

      events.push(
        `Dialogue: 0,${formatAssTime(segStart)},${formatAssTime(segEnd)},Default,,0,0,0,,${styledText}`
      );
    });
  }

  const assPath = path.join(episodeDir, 'captions.ass');
  fs.writeFileSync(assPath, header + events.join('\n'), 'utf-8');
  console.log(`✅ Generated captions.ass at ${assPath}`);
}

if (require.main === module) {
  const episodeId = process.argv[2];
  if (!episodeId) {
    console.error('Usage: tsx scripts/generate-ass.ts <episode_id>');
    process.exit(1);
  }
  generateAssSubtitle(path.resolve('assets/episodes', episodeId));
}
