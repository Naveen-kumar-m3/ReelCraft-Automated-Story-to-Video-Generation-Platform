'use client';

import { motion, AnimatePresence } from 'framer-motion';
import type { PipelineStage } from '@/lib/types';

interface Props {
  prompt: string; onPromptChange: (v: string) => void;
  duration: number; onDurationChange: (n: number) => void;
  videoModel: 'kling' | 'minimax' | 'local' | 'runway' | 'luma'; onModelChange: (m: 'kling' | 'minimax' | 'local' | 'runway' | 'luma') => void;
  testMode: boolean; onTestModeChange: (v: boolean) => void;
  onGenerate: () => void; isRunning: boolean;
  stage: PipelineStage; stageMessage: string;
  onReset?: () => void;
}

const STEPS = [
  { key: 'parsing', label: 'Parse Story' },
  { key: 'generating_images', label: 'Generate Images' },
  { key: 'generating_videos', label: 'Animate Scenes' },
  { key: 'generating_audio', label: 'Sound & Music' },
  { key: 'merging', label: 'Compose Film' },
  { key: 'complete', label: 'Done' },
];

export default function HeroInput({ prompt, onPromptChange, duration, onDurationChange, videoModel, onModelChange, testMode, onTestModeChange, onGenerate, isRunning, stage, stageMessage, onReset }: Props) {
  const sceneCount = Math.ceil(duration * 4);
  const stepIdx = STEPS.findIndex(s => s.key === stage);

  return (
    <section style={{ paddingTop: 80, paddingBottom: 32 }}>
      {/* Title */}
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1 }} style={{ textAlign: 'center', marginBottom: 56 }}>
        <p style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 11, letterSpacing: '0.5em', textTransform: 'uppercase', color: 'var(--accent-blue)', opacity: 0.7, marginBottom: 20 }}>
          ✦ AI STORY FILMMAKER ✦
        </p>
        <h1 className="font-display" style={{ fontSize: 'clamp(48px, 8vw, 96px)', fontWeight: 900, lineHeight: 1, marginBottom: 20 }}>
          <span className="gradient-text">Story</span>
          <br />
          <span style={{ color: 'var(--text-primary)' }}>to Film</span>
        </h1>
        <p style={{ maxWidth: 480, margin: '0 auto', color: 'var(--text-muted)', lineHeight: 1.7, fontSize: 16 }}>
          Tell us any story. Gemini AI breaks it into scenes, generates consistent
          photorealistic images, animates each one, then delivers your finished film.
        </p>
      </motion.div>

      {/* Input card */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="glass-card glow-blue" style={{ padding: 32 }}>

        {/* Textarea */}
        <div style={{ marginBottom: 24 }}>
          <label style={{ display: 'block', fontFamily: 'JetBrains Mono, monospace', fontSize: 11, letterSpacing: '0.3em', textTransform: 'uppercase', color: 'var(--accent-blue)', marginBottom: 12 }}>
            Your Story
          </label>
          <textarea
            value={prompt} onChange={e => onPromptChange(e.target.value)}
            disabled={isRunning} rows={6}
            placeholder="Describe any story... e.g. 'A lonely lighthouse keeper discovers a glass bottle containing a letter from 1943. As he reads it, he realizes it was written by a young sailor who fell in love with the same lighthouse. He embarks on a journey to find the sailor's descendants and deliver the letter that was never sent.'"
            style={{ width: '100%', background: 'var(--bg-primary)', border: '1px solid var(--border)', borderRadius: 12, padding: '16px 20px', color: 'var(--text-primary)', fontFamily: 'DM Sans, sans-serif', fontSize: 15, lineHeight: 1.75, resize: 'none', outline: 'none', transition: 'border-color 0.3s', opacity: isRunning ? 0.5 : 1 }}
            onFocus={e => e.currentTarget.style.borderColor = 'var(--border-accent)'}
            onBlur={e => e.currentTarget.style.borderColor = 'var(--border)'}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
            <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 11, color: 'var(--text-dim)' }}>{prompt.length} chars</span>
            <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 11, color: 'var(--text-dim)' }}>{sceneCount} scenes × 15s ≈ {duration} min film</span>
          </div>
        </div>

        {/* Controls */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, marginBottom: 32 }}>
          {/* Duration */}
          <div>
            <label style={{ display: 'block', fontFamily: 'JetBrains Mono, monospace', fontSize: 11, letterSpacing: '0.3em', textTransform: 'uppercase', color: 'var(--accent-gold)', marginBottom: 12 }}>
              Duration: {duration} min ({sceneCount} scenes)
            </label>
            <input type="range" min={2} max={10} step={0.5} value={duration}
              onChange={e => onDurationChange(Number(e.target.value))}
              disabled={isRunning}
              style={{ width: '100%', accentColor: 'var(--accent-gold)', opacity: isRunning ? 0.5 : 1 }} />
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
              <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: 'var(--text-dim)' }}>2 min</span>
              <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: 'var(--text-dim)' }}>10 min</span>
            </div>
          </div>

          {/* Model */}
          <div>
            <label style={{ display: 'block', fontFamily: 'JetBrains Mono, monospace', fontSize: 11, letterSpacing: '0.3em', textTransform: 'uppercase', color: 'var(--accent-blue)', marginBottom: 12 }}>
              Video Model
            </label>
            <div style={{ display: 'flex', gap: 12 }}>
              {(['runway', 'luma', 'kling', 'minimax', 'local'] as const).map(m => (
                <button key={m} onClick={() => onModelChange(m)} disabled={isRunning}
                  style={{ flex: 1, padding: '10px 6px', borderRadius: 10, border: `1px solid ${videoModel === m ? 'var(--accent-blue)' : 'var(--border)'}`, background: videoModel === m ? 'rgba(99,179,237,0.12)' : 'transparent', color: videoModel === m ? 'var(--accent-blue)' : 'var(--text-dim)', fontFamily: 'JetBrains Mono, monospace', fontSize: 10, letterSpacing: '0.05em', textTransform: 'uppercase', cursor: isRunning ? 'not-allowed' : 'pointer', transition: 'all 0.2s', opacity: isRunning ? 0.5 : 1 }}>
                  {m === 'kling' ? 'Kling' : m === 'minimax' ? 'Minimax' : m === 'runway' ? 'Runway Gen3' : m === 'luma' ? 'Luma Ray' : '🎨 Local'}
                </button>
              ))}
            </div>
            <p style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: 'var(--text-dim)', marginTop: 8 }}>
              {videoModel === 'kling' ? 'Free: 166 credits/day ≈ 33 clips' : videoModel === 'runway' ? 'Requires RUNWAYML_API_SECRET in .env.local' : videoModel === 'luma' ? 'Requires LUMA_API_KEY in .env.local' : videoModel === 'local' ? '100% Free (Ken Burns Cinematic Pan)' : 'Free trial credits on signup'}
            </p>
          </div>
        </div>

        {/* Buttons */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: isRunning ? 'not-allowed' : 'pointer' }}>
            <input type="checkbox" checked={testMode} onChange={e => onTestModeChange(e.target.checked)} disabled={isRunning} style={{ accentColor: 'var(--accent-blue)', width: 16, height: 16 }} />
            <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 11, color: testMode ? 'var(--accent-blue)' : 'var(--text-dim)', textTransform: 'uppercase' }}>
              🧪 Fast Test Mode (Generates ONLY 1 Scene + Quick API Health Check)
            </span>
          </label>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <motion.button onClick={onGenerate} disabled={isRunning || !prompt.trim()}
            whileHover={!isRunning && prompt.trim() ? { scale: 1.02 } : {}}
            whileTap={!isRunning && prompt.trim() ? { scale: 0.98 } : {}}
            style={{ padding: '14px 40px', borderRadius: 12, border: '1px solid rgba(99,179,237,0.4)', background: isRunning ? 'rgba(99,179,237,0.1)' : 'linear-gradient(135deg, #63b3ed, #4299e1)', color: isRunning ? 'var(--accent-blue)' : '#0d1220', fontFamily: 'Playfair Display, serif', fontWeight: 700, fontSize: 15, cursor: isRunning || !prompt.trim() ? 'not-allowed' : 'pointer', opacity: !prompt.trim() ? 0.4 : 1, transition: 'all 0.3s', minWidth: 180 }}>
            {isRunning ? (
              <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ width: 14, height: 14, border: '2px solid currentColor', borderTopColor: 'transparent', borderRadius: '50%', display: 'inline-block', animation: 'spin 0.8s linear infinite' }} />
                Processing...
              </span>
            ) : '▶ Generate Film'}
          </motion.button>

          {onReset && (
            <button onClick={onReset} style={{ padding: '14px 24px', borderRadius: 12, border: '1px solid var(--border)', background: 'transparent', color: 'var(--text-muted)', fontFamily: 'JetBrains Mono, monospace', fontSize: 11, letterSpacing: '0.2em', textTransform: 'uppercase', cursor: 'pointer' }}>
              ↺ New Story
            </button>
          )}
          </div>
        </div>

        {/* Progress steps */}
        <AnimatePresence>
          {isRunning && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
              style={{ marginTop: 32, paddingTop: 32, borderTop: '1px solid var(--border)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                {STEPS.map((step, i) => (
                  <div key={step.key} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ width: 8, height: 8, borderRadius: '50%', background: i <= stepIdx ? 'var(--accent-blue)' : 'var(--border)', boxShadow: i === stepIdx ? '0 0 8px var(--accent-blue)' : 'none', transition: 'all 0.5s' }} />
                    {i < STEPS.length - 1 && <div style={{ width: 24, height: 1, background: i < stepIdx ? 'var(--accent-blue)' : 'var(--border)', transition: 'all 0.5s' }} />}
                  </div>
                ))}
              </div>
              <p style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 12, color: 'var(--accent-blue)' }}>{stageMessage}</p>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </section>
  );
}
