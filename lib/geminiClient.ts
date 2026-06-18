import { GoogleGenerativeAI } from '@google/generative-ai';

/**
 * THREE-LAYER CHARACTER CONSISTENCY SYSTEM
 * ═════════════════════════════════════════
 *
 * LAYER 1 — Gemini Description Lock (lib/geminiClient.ts)
 *   Gemini extracts a "character_consistency_anchor" from the user's story.
 *   This is an exhaustive paragraph describing every character's physical traits.
 *   It is injected verbatim into EVERY image prompt sent to FLUX.
 *   Example anchor: "MAYA: 28yo South Indian woman, oval face, almond dark-brown
 *   eyes, arched brows, button nose, full pink lips, warm golden-brown skin,
 *   long wavy black hair in loose bun, navy denim jacket, white tee, dark jeans..."
 *
 * LAYER 2 — Fixed FLUX Seed (app/api/generate-images/route.ts)
 *   FLUX.1-dev uses seed=42 for EVERY image. Same seed = same random initialization
 *   = FLUX draws from the same "latent face" each time it renders the character.
 *   This is the most powerful consistency mechanism for image generation models.
 *
 * LAYER 3 — Image Keyframe Anchoring (app/api/generate-videos/route.ts)
 *   Both Kling and Minimax accept the generated image as frame 0 (first keyframe).
 *   The video starts from exactly the generated image face — so videos automatically
 *   inherit the character consistency from the images.
 *
 * RESULT: All images show the same face. All videos start from those images.
 * The character's appearance is locked across the entire film.
 */

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

export function getGeminiFlash() {
  return genAI.getGenerativeModel({ model: 'gemini-2.0-flash-exp' });
}

export function injectCharacterAnchor(prompt: string, anchor: string): string {
  return `${prompt}\n\nCHARACTER CONSISTENCY — ALL CHARACTERS MUST MATCH EXACTLY: ${anchor}\n\nStyle: photorealistic, 8K, hyperdetailed, cinematic, no cartoon, no illustration.`;
}
