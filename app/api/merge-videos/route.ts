import { NextRequest, NextResponse } from 'next/server';
import ffmpeg from 'fluent-ffmpeg';
import ffmpegPath from 'ffmpeg-static';
// @ts-ignore
import ffprobeStatic from 'ffprobe-static';
import fs from 'fs';
import path from 'path';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';

if (ffmpegPath) ffmpeg.setFfmpegPath(ffmpegPath);
// Use the path property from the static package
if (ffprobeStatic?.path) ffmpeg.setFfprobePath(ffprobeStatic.path);

const TMP = '/tmp/story-to-video';

function ensureTmp(dir: string) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

async function downloadClip(url: string, dest: string): Promise<void> {
  if (url.startsWith('data:')) {
    const base64Str = url.split(',')[1];
    fs.writeFileSync(dest, Buffer.from(base64Str, 'base64'));
    return;
  }
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) throw new Error(`Download failed ${res.status}: ${url.slice(0, 80)}`);
  const fileStream = fs.createWriteStream(dest);
  // @ts-ignore
  await pipeline(Readable.fromWeb(res.body), fileStream);
}

function getClipDuration(filepath: string): Promise<number> {
  return new Promise((resolve, reject) => {
    ffmpeg.ffprobe(filepath, (err: any, meta: any) => {
      if (err) reject(err);
      else resolve(meta?.format?.duration || 5);
    });
  });
}

function reencodeClip(input: string, output: string): Promise<void> {
  // We ensure there is a silent audio track using anullsrc so acrossfade won't fail
  return new Promise((resolve, reject) => {
    ffmpeg(input)
      .input('anullsrc')
      .inputFormat('lavfi')
      .videoCodec('libx264')
      .audioCodec('aac')
      .outputOptions([
        '-r 24',
        '-vf scale=1344:768:force_original_aspect_ratio=decrease,pad=1344:768:(ow-iw)/2:(oh-ih)/2',
        '-pix_fmt yuv420p',
        '-crf 22',
        '-preset fast',
        '-shortest',
        '-movflags +faststart',
      ])
      .output(output)
      .on('end', () => resolve())
      .on('error', (e: Error) => reject(new Error(`Reencode error: ${e.message}`)))
      .run();
  });
}

function mergeVideoOnly(clips: string[], output: string, transition = 0.8): Promise<{ finalPath: string, timestamps: number[] }> {
  return new Promise(async (resolve, reject) => {
    if (clips.length === 0) return reject(new Error('No clips to merge'));
    const timestamps = [0];

    if (clips.length === 1) {
      fs.copyFileSync(clips[0], output);
      return resolve({ finalPath: output, timestamps });
    }

    const durations: number[] = [];
    for (const c of clips) durations.push(await getClipDuration(c));

    let filterComplex = '';
    let vLabel = '[0:v]';
    let offset = 0;

    for (let i = 1; i < clips.length; i++) {
      offset += durations[i - 1] - transition;
      timestamps.push(offset);
      const isLast = i === clips.length - 1;
      const vOut = isLast ? '[vfinal]' : `[v${i}]`;
      filterComplex += `${vLabel}[${i}:v]xfade=transition=fade:duration=${transition}:offset=${offset.toFixed(3)}${vOut};`;
      vLabel = vOut;
    }
    filterComplex = filterComplex.replace(/;$/, '');

    let cmd = ffmpeg();
    clips.forEach(c => cmd.input(c));

    cmd
      .complexFilter(filterComplex)
      .outputOptions(['-map [vfinal]', '-c:v libx264', '-crf 18', '-preset slow', '-pix_fmt yuv420p', '-movflags +faststart'])
      .output(output)
      .on('end', () => resolve({ finalPath: output, timestamps }))
      .on('error', (e: Error) => reject(new Error(`FFmpeg merge error: ${e.message}`)))
      .run();
  });
}

function overlayAudio(videoPath: string, bgmPath: string | null, sfxPaths: {path: string, ts: number}[], outputPath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    let cmd = ffmpeg(videoPath);
    let filterComplex = '';
    let mixInputs = '';
    let audioInputs = 0;

    // 1. Background Music (looped)
    if (bgmPath) {
      cmd.input(bgmPath).inputOptions(['-stream_loop -1']); // loop bgm
      filterComplex += `[1:a]volume=0.10,pan=stereo|c0=c0|c1=c1[bgm];`;
      mixInputs += `[bgm]`;
      audioInputs++;
    }

    // 2. SFX clips with precise delays
    sfxPaths.forEach((sfx, i) => {
      const idx = audioInputs + 1; // offset by 1 because 0 is the video
      cmd.input(sfx.path);
      const delayMs = Math.floor(sfx.ts * 1000);
      // Ensure SFX is stereo before mixing
      filterComplex += `[${idx}:a]adelay=${delayMs}|${delayMs},volume=1.0,pan=stereo|c0=c0|c1=c1[sfx${i}];`;
      mixInputs += `[sfx${i}]`;
      audioInputs++;
    });

    if (audioInputs === 0) {
      // No audio to overlay, just copy video
      fs.copyFileSync(videoPath, outputPath);
      return resolve();
    }

    if (audioInputs === 1) {
      // amix crashes if inputs=1. Just use mapping.
      const singleInput = bgmPath ? '[bgm]' : '[sfx0]';
      filterComplex += `${singleInput}volume=1.0[aout]`;
    } else {
      // Mix all audio inputs together and compensate for amix volume reduction (1/N)
      filterComplex += `${mixInputs}amix=inputs=${audioInputs}:duration=longest:dropout_transition=2,volume=${audioInputs}[aout]`;
    }

    cmd
      .complexFilter(filterComplex)
      .outputOptions([
        '-map 0:v', 
        '-map [aout]', 
        '-c:v copy', 
        '-c:a aac', 
        '-b:a 192k', 
        '-shortest', 
        '-movflags +faststart'
      ])
      .output(outputPath)
      .on('start', (c) => console.log('[AudioOverlay] Running:', c))
      .on('end', () => {
        console.log('[AudioOverlay] Completed successfully');
        resolve();
      })
      .on('error', (e: Error) => reject(new Error(`Audio Overlay error: ${e.message}`)))
      .run();
  });
}

export async function POST(req: NextRequest) {
  const sessionId = Date.now().toString();
  const rawDir = path.join(TMP, sessionId, 'raw');
  const encDir = path.join(TMP, sessionId, 'enc');
  const audioDir = path.join(TMP, sessionId, 'audio');
  ensureTmp(rawDir); ensureTmp(encDir); ensureTmp(audioDir);

  try {
    const { videos, audio = [] } = await req.json();
    const successful = videos.filter((v: any) => v.status === 'success' && v.video_url);

    if (successful.length === 0) {
      return NextResponse.json({ success: false, error: 'No successful video clips to merge' }, { status: 400 });
    }

    // Download Videos
    const rawPaths: string[] = [];
    for (let i = 0; i < successful.length; i++) {
      const dest = path.join(rawDir, `clip_${i}.mp4`);
      await downloadClip(successful[i].video_url, dest);
      rawPaths.push(dest);
    }

    // Re-encode Videos
    const encPaths: string[] = [];
    for (let i = 0; i < rawPaths.length; i++) {
      const dest = path.join(encDir, `clip_${i}_enc.mp4`);
      await reencodeClip(rawPaths[i], dest);
      encPaths.push(dest);
    }

    // Merge Videos
    const mergedVideoPath = path.join(TMP, sessionId, 'merged_video.mp4');
    const { timestamps } = await mergeVideoOnly(encPaths, mergedVideoPath, 0.8);

    // Download Audio
    let bgmPath: string | null = null;
    let sfxPaths: {path: string, ts: number}[] = [];
    
    for (let i = 0; i < audio.length; i++) {
      const a = audio[i];
      if (a.status === 'success' && a.audio_url) {
        const dest = path.join(audioDir, `audio_${i}.wav`);
        
        try {
          await downloadClip(a.audio_url, dest);
          
          if (a.type === 'music' && !bgmPath) {
            bgmPath = dest;
          } else if (a.type === 'tts' && typeof a.scene_number !== 'undefined') {
            const vIdx = successful.findIndex((v: any) => v.scene_number === a.scene_number);
            if (vIdx >= 0) {
              sfxPaths.push({ path: dest, ts: timestamps[vIdx] || 0 });
            }
          } else if (a.type === 'sfx' && typeof a.scene_number !== 'undefined') {
            const vIdx = successful.findIndex((v: any) => v.scene_number === a.scene_number);
            if (vIdx >= 0) {
              // Offset SFX by 2.0s so it doesn't overlap the Voiceover
              sfxPaths.push({ path: dest, ts: (timestamps[vIdx] || 0) + 2.0 });
            }
          }
        } catch (downloadErr: any) {
          console.error(`[Audio Warning] Skipping track ${i}:`, downloadErr.message);
        }
      }
    }

    // Overlay Audio
    const finalPath = path.join(TMP, sessionId, 'final.mp4');
    await overlayAudio(mergedVideoPath, bgmPath, sfxPaths, finalPath);

    const buffer = fs.readFileSync(finalPath);
    const base64 = buffer.toString('base64');
    try { fs.rmSync(path.join(TMP, sessionId), { recursive: true, force: true }); } catch {}

    return NextResponse.json({
      success: true,
      video_base64: base64,
      mime_type: 'video/mp4',
      clip_count: successful.length,
    });

  } catch (err: any) {
    console.error('[API Error merge-videos]', err.message);
    try { fs.rmSync(path.join(TMP, sessionId), { recursive: true, force: true }); } catch {}
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
