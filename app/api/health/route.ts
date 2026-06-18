import { NextResponse } from 'next/server';

export async function GET() {
  const results: any = { status: 'healthy', checks: [] };

  const checkItem = (name: string, ok: boolean, error?: string) => {
    results.checks.push({ name, status: ok ? 'ok' : 'error', error });
    if (!ok) results.status = 'error';
  };

  // 1. Groq (Parsing)
  try {
    const groqKey = process.env.GROQ_API_KEY;
    if (!groqKey || groqKey.includes('your_')) throw new Error('Key missing or invalid placeholder');
    
    const r = await fetch('https://api.groq.com/openai/v1/models', {
      headers: { Authorization: `Bearer ${groqKey}` }
    });
    if (!r.ok) throw new Error(`Groq API Auth Failed: ${r.status}`);
    checkItem('Groq Story Parser (Llama 3)', true);
  } catch (e: any) {
    checkItem('Groq Story Parser (Llama 3)', false, e.message);
  }

  // 1.5 Pollinations FLUX
  try {
    const r = await fetch('https://image.pollinations.ai/prompt/test?width=1&height=1', { 
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' } 
    });
    if (!r.ok) throw new Error(`API Down: ${r.status}`);
    checkItem('Pollinations FLUX (Images)', true);
  } catch (e: any) {
    checkItem('Pollinations FLUX (Images)', false, e.message);
  }

  // 2. HuggingFace API Check (Powers FLUX Images, Music, and SFX)
  try {
    const hfKey = process.env.HUGGINGFACE_API_KEY;
    if (!hfKey || hfKey.includes('your_')) throw new Error('Key missing or invalid placeholder');
    const r = await fetch('https://huggingface.co/api/whoami-v2', {
      headers: { Authorization: `Bearer ${hfKey}` }
    });
    if (!r.ok) throw new Error(`HF Auth Failed: ${r.status}`);
    checkItem('HuggingFace (FLUX Images, Music, & SFX)', true);
  } catch (e: any) {
    checkItem('HuggingFace (FLUX Images, Music, & SFX)', false, e.message);
  }

  // 4. Kling AI (Videos)
  try {
    const kling = process.env.KLING_API_KEY;
    if (!kling || kling.includes('your_')) throw new Error('Key missing or invalid placeholder');
    checkItem('Kling AI (Animation)', true);
  } catch (e: any) {
    checkItem('Kling AI (Animation)', false, e.message);
  }

  // 5. Minimax (Videos)
  try {
    const mini = process.env.MINIMAX_API_KEY;
    if (!mini || mini.includes('your_')) throw new Error('Key missing or invalid placeholder');
    // Using a simple endpoint ping if possible, otherwise just presence check.
    checkItem('Minimax AI (Animation)', true);
  } catch (e: any) {
    checkItem('Minimax AI (Animation)', false, e.message);
  }

  return NextResponse.json(results);
}
