'use client';

import { motion } from 'framer-motion';
import type { GeneratedImage } from '@/lib/types';

interface Props { images: GeneratedImage[]; isLoading: boolean; totalExpected: number; }

export default function ImageGallery({ images, isLoading, totalExpected }: Props) {
  const doneCount = images.filter(i => i.status === 'success').length;

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 32 }}>
        <div style={{ width: 2, height: 32, background: 'linear-gradient(to bottom, transparent, var(--accent-gold))' }} />
        <div>
          <p style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10, letterSpacing: '0.4em', textTransform: 'uppercase', color: 'var(--text-dim)' }}>Section II</p>
          <h2 className="font-display" style={{ fontSize: 24, color: 'var(--accent-gold)' }}>
            Generated Scenes
            {isLoading && <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 13, color: 'var(--text-dim)', marginLeft: 12 }}>{doneCount}/{totalExpected}</span>}
          </h2>
        </div>
        <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
        {images.map((img, idx) => (
          <motion.div key={img.scene_number}
            initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: idx * 0.04 }}
            style={{ position: 'relative', aspectRatio: '16/9', borderRadius: 12, overflow: 'hidden', border: '1px solid var(--border)' }}>

            {img.status === 'pending' || !img.data_url ? (
              <div className="skeleton" style={{ width: '100%', height: '100%' }} />
            ) : img.status === 'failed' ? (
              <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(252,129,129,0.1)', flexDirection: 'column', gap: 8, padding: 16 }}>
                <span style={{ fontSize: 24 }}>⚠</span>
                <p style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: 'var(--accent-rose)', textAlign: 'center' }}>Failed</p>
                <p style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, color: 'var(--text-dim)', textAlign: 'center' }}>{img.error || 'Unknown error'}</p>
              </div>
            ) : (
              <>
                <img src={img.data_url} alt={img.title} style={{ width: '100%', height: '100%', objectFit: 'cover', transition: 'transform 0.7s' }}
                  onMouseEnter={e => (e.currentTarget.style.transform = 'scale(1.05)')}
                  onMouseLeave={e => (e.currentTarget.style.transform = 'scale(1)')} />
                <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(0,0,0,0.8), transparent 50%)' }} />
                <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: 16 }}>
                  <p style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: 'var(--accent-blue)' }}>{String(img.scene_number).padStart(2,'0')}</p>
                  <p className="font-display" style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>{img.title}</p>
                </div>
                {/* Hover prompt overlay */}
                <div style={{ position: 'absolute', inset: 0, padding: 16, display: 'flex', alignItems: 'center', background: 'rgba(8,11,20,0.93)', opacity: 0, transition: 'opacity 0.3s' }}
                  onMouseEnter={e => (e.currentTarget.style.opacity = '1')}
                  onMouseLeave={e => (e.currentTarget.style.opacity = '0')}>
                  <p style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: 'var(--text-muted)', lineHeight: 1.6 }}>
                    {img.prompt_used?.slice(0, 220)}...
                  </p>
                </div>
              </>
            )}
          </motion.div>
        ))}

        {/* Extra skeletons for pending slots */}
        {isLoading && Array.from({ length: Math.max(0, totalExpected - images.length) }).map((_, i) => (
          <div key={`sk-${i}`} className="skeleton" style={{ aspectRatio: '16/9', borderRadius: 12, border: '1px solid var(--border)' }} />
        ))}
      </div>
    </div>
  );
}
