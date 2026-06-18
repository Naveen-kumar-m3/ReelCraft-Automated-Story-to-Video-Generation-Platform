'use client';

import { useState, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { ParsedStory, GeneratedImage, GeneratedVideo, PipelineStage } from '@/lib/types';
import HeroInput from '@/components/HeroInput';
import StoryPanel from '@/components/StoryPanel';
import ImageGallery from '@/components/ImageGallery';
import VideoStrip from '@/components/VideoStrip';
import FinalPlayer from '@/components/FinalPlayer';

const STAGE_MSG: Record<PipelineStage, string> = {
  idle: '',
  parsing: 'Groq Llama 3 is reading your story and crafting a cinematic breakdown...',
  generating_images: 'HuggingFace FLUX.1-dev is painting your scenes...',
  paused_for_approval: 'Image Generation Complete. Review the frame below and click Continue to animate it.',
  generating_videos: 'Video AI is animating each scene — allow 3–5 minutes per clip...',
  generating_audio: 'HuggingFace is composing the soundtrack and sound effects...',
  merging: 'FFmpeg is composing your final film with crossfade transitions...',
  complete: 'Your film is ready.',
  error: 'An error occurred.',
};

export default function HomePage() {
  const [stage, setStage] = useState<PipelineStage>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [healthStatus, setHealthStatus] = useState<any>(null);
  const [isCheckingHealth, setIsCheckingHealth] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [duration, setDuration] = useState(2);
  const [videoModel, setVideoModel] = useState<'kling' | 'minimax' | 'local' | 'runway' | 'luma'>('local');
  const [testMode, setTestMode] = useState(false);
  const [story, setStory] = useState<ParsedStory | null>(null);
  const [images, setImages] = useState<GeneratedImage[]>([]);
  const [videos, setVideos] = useState<GeneratedVideo[]>([]);
  const [finalBase64, setFinalBase64] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);
  const continueRef = useRef<(() => void) | null>(null);

  const scrollDown = () =>
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 150);

  const checkHealth = async () => {
    setIsCheckingHealth(true);
    try {
      const res = await fetch('/api/health').then(r => r.json());
      setHealthStatus(res);
    } catch (err: any) {
      setHealthStatus({ status: 'error', checks: [{ name: 'Network', status: 'error', error: err.message }] });
    }
    setIsCheckingHealth(false);
  };

  const reset = () => {
    setStage('idle');
    setErrorMsg('');
    setStory(null);
    setImages([]);
    setVideos([]);
    setFinalBase64('');
  };

  const run = useCallback(async () => {
    if (!prompt.trim() || (stage !== 'idle' && stage !== 'error')) return;
    reset();
    setPrompt(prompt); // keep prompt after reset

    try {
      // ── 1. PARSE ──
      setStage('parsing');
      scrollDown();
      const p1 = await fetch('/api/parse-story', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_prompt: prompt, duration_minutes: duration }),
      }).then(r => r.json());
      if (!p1.success) throw new Error(`Parse failed: ${p1.error}`);
      let parsedStory: ParsedStory = p1.data;
      if (testMode && parsedStory.scenes.length > 0) {
        parsedStory.scenes = [parsedStory.scenes[0]];
        parsedStory.scenes[0].scene_number = 1;
      }
      setStory(parsedStory);
      scrollDown();

      // ── 2. IMAGES ──
      setStage('generating_images');
      // Pre-populate with pending entries so skeletons appear immediately
      setImages(parsedStory.scenes.map(s => ({
        scene_number: s.scene_number, title: s.title,
        data_url: null, prompt_used: s.image_prompt, status: 'pending',
      })));
      scrollDown();
      const p2 = await fetch('/api/generate-images', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenes: parsedStory.scenes,
          character_consistency_anchor: parsedStory.character_consistency_anchor,
        }),
      }).then(r => r.json());
      if (!p2.success) throw new Error(`Image gen failed: ${p2.error}`);
      setImages(p2.images);
      scrollDown();

      if (testMode) {
        setStage('paused_for_approval');
        await new Promise<void>((resolve) => {
          continueRef.current = resolve;
        });
      }

      // ── 3. VIDEOS ──
      setStage('generating_videos');
      setVideos(p2.images.map((img: GeneratedImage) => ({
        scene_number: img.scene_number, title: img.title,
        video_url: null, model_used: videoModel, status: 'pending',
      })));
      scrollDown();
      const p3 = await fetch('/api/generate-videos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          images: p2.images,
          scenes: parsedStory.scenes,
          video_model: videoModel,
        }),
      }).then(r => r.json());
      if (!p3.success) throw new Error(`Video gen failed: ${p3.error}`);
      setVideos(p3.videos);
      scrollDown();

      // ── 3.5 AUDIO ──
      setStage('generating_audio');
      scrollDown();
      const pAudio = await fetch('/api/generate-audio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          music_prompt: parsedStory.music_prompt,
          scenes: parsedStory.scenes
        }),
      }).then(r => r.json());
      const audioResults = pAudio.success ? pAudio.audio : [];
      scrollDown();

      // ── 4. MERGE ──
      setStage('merging');
      scrollDown();
      const p4 = await fetch('/api/merge-videos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ videos: p3.videos, audio: audioResults }),
      }).then(r => r.json());
      if (!p4.success) throw new Error(`Merge failed: ${p4.error}`);
      setFinalBase64(p4.video_base64);
      setStage('complete');
      scrollDown();

    } catch (err: any) {
      setErrorMsg(err.message);
      setStage('error');
    }
  }, [prompt, duration, videoModel, stage, testMode]);

  const isRunning = !['idle', 'complete', 'error'].includes(stage);

  return (
    <div style={{ background: 'var(--bg-primary)', minHeight: '100vh' }}>
      {/* API Health Button */}
      <div style={{ position: 'fixed', top: 20, right: 20, zIndex: 50 }}>
        <button onClick={checkHealth} disabled={isCheckingHealth} style={{ padding: '8px 16px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text-muted)', fontSize: 12, fontFamily: 'JetBrains Mono, monospace', display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', transition: 'all 0.2s' }}>
          {isCheckingHealth ? '⏳ Checking...' : '🩺 API Diagnostics'}
        </button>
      </div>

      <AnimatePresence>
        {healthStatus && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <motion.div initial={{ y: 20 }} animate={{ y: 0 }} style={{ background: 'var(--bg-card)', border: '1px solid rgba(99,179,237,0.3)', padding: 32, borderRadius: 16, width: 400, maxWidth: '90%' }}>
              <h3 style={{ fontSize: 20, marginBottom: 20, color: 'var(--text-primary)', fontFamily: 'Playfair Display, serif' }}>API Diagnostics</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 32 }}>
                {healthStatus.checks.map((c: any, i: number) => (
                  <div key={i} style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 8, padding: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: 13, color: 'var(--text-primary)', fontFamily: 'DM Sans, sans-serif' }}>{c.name}</span>
                      <span style={{ fontSize: 12, color: c.status === 'ok' ? '#48bb78' : '#fc8181', fontFamily: 'JetBrains Mono, monospace', fontWeight: 600 }}>{c.status === 'ok' ? 'OK' : 'FAIL'}</span>
                    </div>
                    {c.error && <div style={{ fontSize: 11, color: '#fc8181', marginTop: 8, fontFamily: 'DM Sans, sans-serif', opacity: 0.9 }}>{c.error}</div>}
                  </div>
                ))}
              </div>
              <button onClick={() => setHealthStatus(null)} style={{ width: '100%', padding: '12px', background: 'var(--accent-blue)', color: '#000', borderRadius: 8, fontWeight: 600, fontFamily: 'JetBrains Mono, monospace', cursor: 'pointer' }}>Close</button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Ambient background blobs */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden" style={{ zIndex: 0 }}>
        <div style={{ position: 'absolute', top: '20%', left: '15%', width: 400, height: 400, borderRadius: '50%', background: 'radial-gradient(circle, #63b3ed, transparent)', filter: 'blur(100px)', opacity: 0.04 }} />
        <div style={{ position: 'absolute', bottom: '25%', right: '15%', width: 350, height: 350, borderRadius: '50%', background: 'radial-gradient(circle, #f6e05e, transparent)', filter: 'blur(100px)', opacity: 0.04 }} />
      </div>

      <div style={{ position: 'relative', zIndex: 1, maxWidth: 1100, margin: '0 auto', padding: '0 24px 128px' }}>
        <HeroInput
          prompt={prompt} onPromptChange={setPrompt}
          duration={duration} onDurationChange={setDuration}
          videoModel={videoModel} onModelChange={setVideoModel}
          testMode={testMode} onTestModeChange={setTestMode}
          onGenerate={run} isRunning={isRunning}
          stage={stage} stageMessage={STAGE_MSG[stage]}
          onReset={stage === 'complete' || stage === 'error' ? reset : undefined}
        />

        <AnimatePresence>
          {stage === 'error' && errorMsg && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              style={{ margin: '32px 0', padding: 20, borderRadius: 12, background: 'rgba(252,129,129,0.08)', border: '1px solid rgba(252,129,129,0.3)' }}>
              <p style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 13, color: '#fc8181' }}>⚠ {errorMsg}</p>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {story && (
            <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} style={{ marginTop: 64 }}>
              <StoryPanel story={story} />
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {images.length > 0 && (
            <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} style={{ marginTop: 64 }}>
              <ImageGallery images={images} isLoading={stage === 'generating_images'} totalExpected={story?.scenes.length || 0} />
              
              {stage === 'paused_for_approval' && (
                <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} style={{ marginTop: 32, textAlign: 'center' }}>
                  <button 
                    onClick={() => { if (continueRef.current) continueRef.current(); }}
                    style={{ padding: '16px 48px', borderRadius: 12, background: 'linear-gradient(135deg, #48bb78, #38a169)', color: '#fff', fontFamily: 'Playfair Display, serif', fontWeight: 700, fontSize: 16, cursor: 'pointer', border: 'none', boxShadow: '0 4px 12px rgba(72, 187, 120, 0.3)' }}
                  >
                    ▶ Proceed to Video Animation
                  </button>
                </motion.div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {videos.length > 0 && (
            <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} style={{ marginTop: 64 }}>
              <VideoStrip videos={videos} images={images} isLoading={stage === 'generating_videos'} />
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {stage === 'merging' && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              style={{ marginTop: 64, textAlign: 'center' }} className="glass-card p-16">
              <div style={{ fontSize: 48, marginBottom: 16 }} className="pulse-glow">🎬</div>
              <h3 className="font-display" style={{ fontSize: 24, color: 'var(--accent-gold)', marginBottom: 8 }}>Composing Your Film</h3>
              <p style={{ color: 'var(--text-muted)' }}>Merging {videos.filter(v => v.status === 'success').length} clips with cinematic crossfade transitions...</p>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {finalBase64 && stage === 'complete' && (
            <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} style={{ marginTop: 64 }}>
              <FinalPlayer
                videoBase64={finalBase64}
                storyTitle={story?.polished_narrative?.slice(0, 80) || 'Your Story Film'}
                clipCount={videos.filter(v => v.status === 'success').length}
                genre={story?.genre || 'film'}
              />
            </motion.div>
          )}
        </AnimatePresence>

        <div ref={bottomRef} />
      </div>
    </div>
  );
}
