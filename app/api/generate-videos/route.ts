import { NextRequest, NextResponse } from 'next/server';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { execSync } from 'child_process';
import ffmpegStatic from 'ffmpeg-static';
import RunwayML from '@runwayml/sdk';
import { LumaAI } from 'lumaai';

function generateKlingJWT(): string {
  const accessKey = process.env.KLING_ACCESS_KEY!;
  const secretKey = process.env.KLING_SECRET_KEY!;
  if (!accessKey || !secretKey) throw new Error('Kling Access/Secret key missing from .env.local');

  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const payload = Buffer.from(JSON.stringify({
    iss: accessKey,
    exp: now + 1800,
    nbf: now - 5,
  })).toString('base64url');

  const signature = crypto
    .createHmac('sha256', secretKey)
    .update(`${header}.${payload}`)
    .digest('base64url');

  return `${header}.${payload}.${signature}`;
}

// ── HELPER: Upload base64 image to tmpfiles.org (free, no auth) ──
async function uploadToTmpFiles(dataUrl: string, filename: string): Promise<string> {
  const base64 = dataUrl.split(',')[1];
  const mime = dataUrl.split(';')[0].split(':')[1] || 'image/jpeg';
  const buffer = Buffer.from(base64, 'base64');
  const blob = new Blob([buffer], { type: mime });

  const form = new FormData();
  form.append('file', blob, filename);

  const res = await fetch('https://tmpfiles.org/api/v1/upload', {
    method: 'POST',
    body: form,
  });
  const data = await res.json();
  if (!data?.data?.url) throw new Error('tmpfiles.org upload failed');

  // Convert view URL to direct download URL
  return data.data.url.replace('https://tmpfiles.org/', 'https://tmpfiles.org/dl/');
}

// ── KLING AI: Image-to-video ──
async function klingGenerate(imageDataUrl: string, prompt: string): Promise<string> {
  const jwt = generateKlingJWT();

  // Strip data URI prefix — Kling's `image` field only accepts raw base64
  const base64 = imageDataUrl.includes(',') ? imageDataUrl.split(',')[1] : imageDataUrl;
  console.log('[Kling] base64 length:', base64?.length, '| JWT ok:', !!jwt);

  const createBody = { model_name: 'kling-v1', image: base64, prompt, cfg_scale: 0.5, mode: 'std', duration: '5', aspect_ratio: '16:9' };
  const createRes = await fetch('https://api.klingai.com/v1/videos/image2video', {
    method: 'POST',
    headers: { Authorization: `Bearer ${jwt}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(createBody),
  });

  const rawCreate = await createRes.text();
  console.log('[Kling] Create status:', createRes.status);
  console.log('[Kling] Create body:', rawCreate.slice(0, 500));

  const createData = JSON.parse(rawCreate);
  const taskId = createData?.data?.task_id;
  if (!taskId) throw new Error(`Kling create failed: ${rawCreate.slice(0, 300)}`);

  console.log('[Kling] Task ID:', taskId, '— polling...');
  for (let i = 0; i < 60; i++) {
    await new Promise(r => setTimeout(r, 5000));
    const poll = await fetch(`https://api.klingai.com/v1/videos/image2video/${taskId}`, {
      headers: { Authorization: `Bearer ${generateKlingJWT()}` },
    });
    const pollData = await poll.json();
    const status = pollData?.data?.task_status;
    console.log(`[Kling] Poll ${i + 1}/60 — status: ${status}`);
    if (status === 'succeed') {
      const url = pollData?.data?.task_result?.videos?.[0]?.url;
      if (!url) throw new Error('Kling succeeded but video URL missing');
      return url;
    }
    if (status === 'failed') throw new Error(`Kling failed: ${pollData?.data?.task_status_msg || JSON.stringify(pollData).slice(0, 200)}`);
  }
  throw new Error('Kling timed out after 5 minutes');
}


// ── MINIMAX HAILUO AI: Image-to-video ──
async function minimaxGenerate(imageDataUrl: string, prompt: string): Promise<string> {
  console.log('[Minimax] Sending create request...');
  const createRes = await fetch('https://api.minimaxi.chat/v1/video_generation', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.MINIMAX_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'video-01', prompt, first_frame_image: imageDataUrl }),
  });
  const createData = await createRes.json();
  console.log('[Minimax] Create response:', JSON.stringify(createData).slice(0, 400));
  const taskId = createData?.task_id;
  if (!taskId) throw new Error(`Minimax create failed (status ${createData?.base_resp?.status_code}): ${createData?.base_resp?.status_msg || JSON.stringify(createData).slice(0, 200)}`);

  // Poll for completion
  for (let i = 0; i < 60; i++) {
    await new Promise(r => setTimeout(r, 5000));
    const poll = await fetch(
      `https://api.minimaxi.chat/v1/query/video_generation?task_id=${taskId}`,
      { headers: { Authorization: `Bearer ${process.env.MINIMAX_API_KEY}` } }
    );
    const pollData = await poll.json();

    if (pollData?.status === 'Success') {
      const fileId = pollData?.file_id;
      if (!fileId) throw new Error('Minimax success but no file_id');

      const dlRes = await fetch(
        `https://api.minimaxi.chat/v1/files/retrieve?file_id=${fileId}`,
        { headers: { Authorization: `Bearer ${process.env.MINIMAX_API_KEY}` } }
      );
      const dlData = await dlRes.json();
      const url = dlData?.file?.download_url;
      if (!url) throw new Error('Minimax: no download URL');
      return url;
    }
    if (pollData?.status === 'Fail') throw new Error('Minimax generation failed');
  }
  throw new Error('Minimax timed out after 5 minutes');
}

// ── STABLE VIDEO DIFFUSION: Free via HuggingFace (uses existing HF key) ──
async function svdGenerate(imageDataUrl: string): Promise<string> {
  const hfKey = process.env.HUGGINGFACE_API_KEY;
  if (!hfKey) throw new Error('HUGGINGFACE_API_KEY missing');
  
  // Convert data URL to blob for multipart upload
  const base64 = imageDataUrl.split(',')[1];
  const mime = imageDataUrl.split(';')[0].split(':')[1] || 'image/jpeg';
  const buffer = Buffer.from(base64, 'base64');
  const blob = new Blob([buffer], { type: mime });
  
  console.log('[SVD] Sending image to HuggingFace Stable-Video-Diffusion...');
  const res = await fetch('https://router.huggingface.co/hf-inference/models/stabilityai/stable-video-diffusion-img2vid-xt', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${hfKey}`,
      'Content-Type': mime,
      'x-wait-for-model': 'true',
    },
    body: buffer,
  });
  
  console.log('[SVD] Response status:', res.status);
  if (!res.ok) {
    const errText = await res.text();
    console.log('[SVD] Error body:', errText.slice(0, 300));
    throw new Error(`SVD failed (${res.status}): ${errText.slice(0, 200)}`);
  }
  
  // HF returns the video as binary
  const videoBuffer = await res.arrayBuffer();
  const videoBase64 = Buffer.from(videoBuffer).toString('base64');
  return `data:video/mp4;base64,${videoBase64}`;
}

// ── RUNWAYML GEN-3 ALPHA: (Requires RUNWAYML_API_SECRET) ──
async function runwayGenerate(imageDataUrl: string, prompt: string): Promise<string> {
  const secret = process.env.RUNWAYML_API_SECRET;
  if (!secret) throw new Error('RUNWAYML_API_SECRET missing in .env.local');
  const client = new RunwayML({ apiKey: secret });

  console.log('[Runway] Triggering Generation...');
  let task: any = await client.imageToVideo.create({
    model: 'gen3a_turbo',
    promptImage: imageDataUrl,
    promptText: prompt,
  });

  let polls = 0;
  while (polls < 24) { // 24 * 5s = 120s timeout
    await new Promise(r => setTimeout(r, 5000));
    task = await client.tasks.retrieve(task.id);
    console.log(`[Runway] Poll ${polls} — status: ${task.status}`);
    
    if (task.status === 'SUCCEEDED' && task.output && task.output[0]) {
      return task.output[0];
    }
    if (task.status === 'FAILED') throw new Error('Runway task failed');
    polls++;
  }
  throw new Error('Runway timeout');
}

// ── LUMA DREAM MACHINE: (Requires LUMA_API_KEY) ──
async function lumaGenerate(imageDataUrl: string, prompt: string): Promise<string> {
  const key = process.env.LUMA_API_KEY;
  if (!key) throw new Error('LUMA_API_KEY missing in .env.local');
  const client = new LumaAI({ authToken: key });

  console.log('[Luma] Triggering Generation...');
  let generation: any = await client.generations.create({
    model: 'ray-2',
    prompt: prompt,
    keyframes: { frame0: { type: 'image', url: imageDataUrl } }
  });

  let polls = 0;
  while (polls < 30) { // 30 * 4s = 120s timeout
    await new Promise(r => setTimeout(r, 4000));
    generation = await client.generations.get(generation.id);
    console.log(`[Luma] Poll ${polls} — status: ${generation.state}`);
    
    if (generation.state === 'completed' && generation.assets?.video) {
      return generation.assets.video as string;
    }
    if (generation.state === 'failed') throw new Error(generation.failure_reason || 'Luma task failed');
    polls++;
  }
  throw new Error('Luma timeout');
}

// ── LOCAL KEN BURNS: Free, no API, no credits, runs on your machine via FFmpeg ──
async function localKenBurns(imageDataUrl: string): Promise<string> {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vidgen-'));
  const inputPath = path.join(tmpDir, 'frame.jpg');
  const outputPath = path.join(tmpDir, 'output.mp4');

  // Write base64 image to disk
  const base64 = imageDataUrl.split(',')[1];
  fs.writeFileSync(inputPath, Buffer.from(base64, 'base64'));

  const ffmpeg = (ffmpegStatic as unknown as string) || 'ffmpeg';
  const fps = 24;
  const duration = 5;
  const frames = fps * duration; // 120

  // Randomized cinematic effects for variety
  const patterns = [
    { name: 'center-zoom', filter: `zoompan=z='min(zoom+0.0015,1.5)':d=${frames}:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'` },
    { name: 'slow-pan-right', filter: `zoompan=z='1.25':d=${frames}:x='on*1.5':y='ih/2-(ih/zoom/2)'` },
    { name: 'slow-pan-left', filter: `zoompan=z='1.25':d=${frames}:x='iw-iw/zoom-on*1.5':y='ih/2-(ih/zoom/2)'` },
    { name: 'tilt-up', filter: `zoompan=z='1.25':d=${frames}:x='iw/2-(iw/zoom/2)':y='ih-ih/zoom-on*1.0'` }
  ];
  const pattern = patterns[Math.floor(Math.random() * patterns.length)];
  console.log(`[LocalKB] Pattern: ${pattern.name}`);

  const cmd = [
    `"${ffmpeg}"`,
    `-y -loop 1 -i "${inputPath}"`,
    `-vf "scale=4000:-2,${pattern.filter}:s=1344x768:fps=${fps}"`,
    `-c:v libx264 -t ${duration} -pix_fmt yuv420p`,
    `-preset fast "${outputPath}"`
  ].join(' ');

  console.log('[LocalKB] Running FFmpeg Ken Burns...');
  execSync(cmd, { stdio: 'pipe' });
  console.log('[LocalKB] Done! Output:', outputPath);

  const videoBuffer = fs.readFileSync(outputPath);
  const videoBase64 = videoBuffer.toString('base64');

  // Cleanup
  fs.rmSync(tmpDir, { recursive: true, force: true });

  return `data:video/mp4;base64,${videoBase64}`;
}


export async function POST(req: NextRequest) {
  try {
    const { images, scenes, video_model = 'kling' } = await req.json();
    const results = [];

    for (const image of images) {
      if (image.status === 'failed' || !image.data_url) {
        results.push({
          scene_number: image.scene_number,
          title: image.title,
          video_url: null,
          model_used: video_model,
          status: 'skipped',
          error: 'Image failed — skipping video',
        });
        continue;
      }

      const scene = scenes.find((s: any) => s.scene_number === image.scene_number);
      const prompt = scene?.video_prompt || 'Cinematic scene, smooth camera movement, dramatic lighting, photorealistic.';

      try {
        let videoUrl: string;

        if (video_model === 'minimax') {
          videoUrl = await minimaxGenerate(image.data_url, prompt);
        } else if (video_model === 'runway') {
          videoUrl = await runwayGenerate(image.data_url, prompt);
        } else if (video_model === 'luma') {
          videoUrl = await lumaGenerate(image.data_url, prompt);
        } else if (video_model === 'svd' || video_model === 'local') {
          // Local Ken Burns — free, instant, no API credits needed
          videoUrl = await localKenBurns(image.data_url);
        } else {
          // Kling (default)
          videoUrl = await klingGenerate(image.data_url, prompt);
        }

        results.push({
          scene_number: image.scene_number,
          title: image.title,
          video_url: videoUrl,
          model_used: video_model,
          status: 'success',
        });
      } catch (err: any) {
        results.push({
          scene_number: image.scene_number,
          title: image.title,
          video_url: null,
          model_used: video_model,
          status: 'failed',
          error: err.message,
        });
      }

      await new Promise(r => setTimeout(r, 2000));
    }

    return NextResponse.json({ success: true, videos: results });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
