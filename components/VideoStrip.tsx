'use client';

import { motion } from 'framer-motion';
import type { GeneratedVideo, GeneratedImage } from '@/lib/types';

interface Props { videos: GeneratedVideo[]; images: GeneratedImage[]; isLoading: boolean; }

export default function VideoStrip({ videos, images, isLoading }: Props) {
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 32 }}>
        <div style={{ width: 2, height: 32, background: 'linear-gradient(to bottom, transparent, var(--accent-rose))' }} />
        <div>
          <p style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10, letterSpacing: '0.4em', textTransform: 'uppercase', color: 'var(--text-dim)' }}>Section III</p>
          <h2 className="font-display" style={{ fontSize: 24, color: 'var(--accent-rose)' }}>Scene Videos</h2>
        </div>
        <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 24 }}>
        {videos.map((video, idx) => {
          const img = images.find(i => i.scene_number === video.scene_number);
          return (
            <motion.div key={video.scene_number}
              initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
              className="glass-card" style={{ overflow: 'hidden', border: video.status === 'success' ? '1px solid rgba(252,129,129,0.2)' : '1px solid var(--border)' }}>

              {/* Media area */}
              <div style={{ position: 'relative', aspectRatio: '16/9', background: '#000' }}>
                {video.video_url ? (
                  <video src={video.video_url} controls loop style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} poster={img?.data_url || undefined} />
                ) : img?.data_url ? (
                  <img src={img.data_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.5 }} />
                ) : (
                  <div className="skeleton" style={{ width: '100%', height: '100%' }} />
                )}

                {video.status === 'pending' && (
                  <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, background: 'rgba(8,11,20,0.5)' }}>
                    <div style={{ width: 32, height: 32, border: '2px solid var(--accent-blue)', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
                    <p style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: 'var(--text-muted)' }}>Animating...</p>
                  </div>
                )}

                {video.status === 'failed' && (
                  <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(252,129,129,0.1)', flexDirection: 'column', gap: 8, padding: 16 }}>
                    <span style={{ fontSize: 24 }}>⚠</span>
                    <p style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: 'var(--accent-rose)', textAlign: 'center' }}>{video.error?.slice(0,80)}</p>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div style={{ padding: '14px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div>
                  <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: 'var(--accent-blue)', marginRight: 10 }}>Scene {String(video.scene_number).padStart(2,'0')}</span>
                  <span style={{ fontSize: 13, color: 'var(--text-primary)' }}>{video.title}</span>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <StatusPill status={video.status} />
                  <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, padding: '3px 8px', borderRadius: 999, background: 'var(--bg-primary)', color: 'var(--text-dim)', border: '1px solid var(--border)' }}>{video.model_used}</span>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const map: Record<string, [string, string]> = {
    pending: ['var(--accent-blue)', '⟳ Pending'],
    success: ['#68d391', '✓ Ready'],
    failed: ['var(--accent-rose)', '✕ Failed'],
    skipped: ['var(--text-dim)', '— Skipped'],
  };
  const [color, label] = map[status] || ['var(--text-dim)', status];
  return (
    <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, padding: '3px 8px', borderRadius: 999, background: `${color}15`, color, border: `1px solid ${color}30` }}>{label}</span>
  );
}
