import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const { user_prompt, duration_minutes } = await req.json();

    if (!user_prompt?.trim()) {
      return NextResponse.json({ success: false, error: 'user_prompt is required' }, { status: 400 });
    }

    if (!process.env.GROQ_API_KEY || process.env.GROQ_API_KEY === 'your_groq_key_here') {
      return NextResponse.json({ success: false, error: 'Groq API key missing in .env.local' }, { status: 400 });
    }

    const scene_count = Math.min(Math.ceil(Number(duration_minutes || 2) * 4), 12);

    const masterPrompt = `You are a cinematic screenwriter. Break the story into exactly ${scene_count} scenes for an AI film.
Respond ONLY with valid JSON. No explanation, no markdown, no code fences.

Required JSON structure:
{
  "polished_narrative": "2-paragraph cinematic summary of the story",
  "genre": "drama or thriller or romance or fantasy or sci-fi or mystery",
  "setting": "time and place",
  "music_prompt": "10-word description of background music mood and instruments",
  "character_consistency_anchor": "One paragraph listing every character with exact physical appearance, clothing and distinguishing marks",
  "characters": [{"name": "string", "physical_description": "very detailed", "clothing": "exact outfit", "distinctive_features": "any marks"}],
  "scenes": [
    {
      "scene_number": 1,
      "title": "4-word evocative title",
      "description": "2 sentences of what happens",
      "emotional_beat": "wonder or tension or grief or hope or joy or dread or relief or love",
      "image_prompt": "Photorealistic cinematic photo. Specific setting and action. Sony A7R V, 50mm f1.8, 8K.",
      "video_prompt": "15-second clip description with camera movement type",
      "sfx_prompt": "Specific ambient sound effects for this scene"
    }
  ]
}

STORY: ${user_prompt}
SCENES REQUIRED: ${scene_count}

Respond with ONLY the JSON:`;

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'llama-3.1-8b-instant',
        messages: [{ role: 'user', content: masterPrompt }],
        temperature: 0.3,
        response_format: { type: 'json_object' },
        max_tokens: 4000,
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error('[parse-story] Groq error:', errText);
      throw new Error(errText);
    }

    const data = await response.json();
    let text = data?.choices?.[0]?.message?.content;
    if (!text) throw new Error(`No content in Groq response: ${JSON.stringify(data).slice(0, 300)}`);
    console.log('[parse-story] Raw response length:', text.length);

    // Strip any markdown wrapping
    text = text.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/i, '').trim();

    const parsed = JSON.parse(text);

    // Inject the character anchor into every image_prompt
    if (parsed.character_consistency_anchor) {
      parsed.scenes = parsed.scenes.map((scene: any) => ({
        ...scene,
        image_prompt: scene.image_prompt.includes('[CHARACTER_ANCHOR]')
          ? scene.image_prompt.replace('[CHARACTER_ANCHOR]', `CHARACTER CONSISTENCY: ${parsed.character_consistency_anchor}`)
          : `CHARACTER CONSISTENCY: ${parsed.character_consistency_anchor}. ${scene.image_prompt}`,
      }));
    }

    return NextResponse.json({ success: true, data: parsed, scene_count });

  } catch (err: any) {
    console.error('[parse-story]', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to parse story' },
      { status: 500 }
    );
  }
}
