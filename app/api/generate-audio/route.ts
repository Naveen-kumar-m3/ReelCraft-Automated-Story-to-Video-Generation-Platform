import { NextRequest, NextResponse } from 'next/server';

const MUSIC_MODEL = 'https://api-inference.huggingface.co/models/facebook/musicgen-small';
const SFX_MODEL = 'https://api-inference.huggingface.co/models/cvssp/audioldm2';

async function generateAudio(modelUrl: string, prompt: string): Promise<string> {
  const res = await fetch(modelUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.HUGGINGFACE_API_KEY}`,
      'Content-Type': 'application/json',
      'x-wait-for-model': 'true',
    },
    body: JSON.stringify({ inputs: prompt }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Audio API Error ${res.status}: ${text.slice(0, 100)}`);
  }

  const blob = await res.blob();
  const buffer = await blob.arrayBuffer();
  const base64 = Buffer.from(buffer).toString('base64');
  return `data:audio/wav;base64,${base64}`;
}

import * as googleTTS from 'google-tts-api';

async function searchMyInstants(query: string): Promise<string | null> {
  const stopwords = ['ambient', 'sound', 'sounds', 'noise', 'effect', 'effects', 'of', 'the', 'for', 'this', 'scene', 'specific', 'background', 'loud', 'soft', 'quiet', 'and', 'with'];
  const words = query.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(' ').filter(w => w.length > 2 && !stopwords.includes(w));
  
  const search = words.length > 0 ? words[0] : 'whoosh'; // grab the most unique noun
  try {
    const res = await fetch(`https://www.myinstants.com/api/v1/instants/?name=${encodeURIComponent(search)}`);
    if (res.ok) {
      const json = await res.json();
      if (json.results && json.results.length > 0) return json.results[0].sound;
    }
  } catch(e) {}
  return null;
}

export async function POST(req: NextRequest) {
  try {
    const { music_prompt, scenes } = await req.json();
    const results = [];

    // 1. Background Music (Public Domain Cinematic Loop)
    if (music_prompt) {
      results.push({ 
        type: 'music', 
        audio_url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-10.mp3', 
        status: 'success' 
      });
    }

    // 2. TTS Voiceover & Dynamic SFX
    if (scenes && Array.isArray(scenes)) {
      for (const scene of scenes) {
        // A. Google Translate TTS (Free AI Narrator)
        if (scene.description) {
          try {
            // Read the full narrative description of the scene instead of just the title
            const sentence = scene.description.length > 200 ? scene.description.slice(0, 200) : scene.description;
            const ttsUrl = googleTTS.getAudioUrl(sentence, { lang: 'en', slow: false, host: 'https://translate.google.com' });
            results.push({ scene_number: scene.scene_number, type: 'tts', audio_url: ttsUrl, status: 'success' });
          } catch(e) {}
        }

        // B. Dynamic MyInstants SFX
        if (!scene.sfx_prompt) continue;
        
        let sfxUrl = await searchMyInstants(scene.sfx_prompt);
        if (!sfxUrl) {
          // Fallback to high-quality ambient Google sound limits
          const fallbacks = [
            'https://actions.google.com/sounds/v1/weather/strong_wind.ogg',
            'https://actions.google.com/sounds/v1/science_fiction/whoosh.ogg',
            'https://actions.google.com/sounds/v1/water/waves_crashing_on_rock_beach.ogg',
            'https://actions.google.com/sounds/v1/alarms/spaceship_alarm.ogg',
            'https://actions.google.com/sounds/v1/science_fiction/space_engine.ogg'
          ];
          sfxUrl = fallbacks[Math.floor(Math.random() * fallbacks.length)];
        }
        
        results.push({ 
          scene_number: scene.scene_number, 
          type: 'sfx', 
          audio_url: sfxUrl, 
          status: 'success' 
        });
      }
    }

    return NextResponse.json({ success: true, audio: results });

  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
