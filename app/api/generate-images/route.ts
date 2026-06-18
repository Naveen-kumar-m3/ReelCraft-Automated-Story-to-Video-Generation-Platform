import { NextRequest, NextResponse } from 'next/server';

const HF_URL = 'https://router.huggingface.co/hf-inference/models/black-forest-labs/FLUX.1-schnell';
const FIXED_SEED = 42; // DO NOT CHANGE — critical for character consistency

async function callFlux(prompt: string, attempt = 0): Promise<string> {
  const hfKey = process.env.HUGGINGFACE_API_KEY;
  if (!hfKey || hfKey.includes('your_')) throw new Error('HuggingFace API key missing from .env.local');

  const res = await fetch(HF_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${hfKey}`,
      'Content-Type': 'application/json',
      'x-wait-for-model': 'true',
    },
    body: JSON.stringify({
      inputs: prompt,
      parameters: {
        guidance_scale: 7.5,
        num_inference_steps: 4,
        width: 1344,
        height: 768,
        seed: FIXED_SEED,
      },
    }),
  });

  if (res.status === 503 && attempt < 3) {
    // Model loading — wait and retry
    await new Promise(r => setTimeout(r, 15000));
    return callFlux(prompt, attempt + 1);
  }

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`HF API error ${res.status}: ${text.slice(0, 200)}`);
  }

  const blob = await res.blob();
  const buffer = await blob.arrayBuffer();
  const base64 = Buffer.from(buffer).toString('base64');
  const mime = blob.type || 'image/jpeg';
  return `data:${mime};base64,${base64}`;
}

export async function POST(req: NextRequest) {
  try {
    const { scenes, character_consistency_anchor } = await req.json();
    const results = [];

    // MUST run sequentially to respect HuggingFace free tier limits
    for (const scene of scenes) {
      const finalPrompt = [
        scene.image_prompt,
        character_consistency_anchor ? `MANDATORY CHARACTER REFERENCE: ${character_consistency_anchor}` : '',
        'Style: photorealistic, 8K resolution, hyperdetailed, cinematic color grade, professional photography, volumetric lighting, no cartoon, no anime, no illustration, no painting, no CGI look, film grain.'
      ].filter(Boolean).join('\n\n');

      try {
        const dataUrl = await callFlux(finalPrompt);
        results.push({
          scene_number: scene.scene_number,
          title: scene.title,
          data_url: dataUrl,
          prompt_used: finalPrompt,
          status: 'success',
        });
      } catch (err: any) {
        console.error(`[Image Error Scene ${scene.scene_number}]`, err.message);
        results.push({
          scene_number: scene.scene_number,
          title: scene.title,
          data_url: null,
          prompt_used: finalPrompt,
          status: 'failed',
          error: err.message,
        });
      }
      
      // Delay explicitly for API safety
      await new Promise(r => setTimeout(r, 1500));
    }

    return NextResponse.json({ success: true, images: results });

  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
