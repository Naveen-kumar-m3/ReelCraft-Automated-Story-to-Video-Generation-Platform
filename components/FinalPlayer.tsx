'use client';

import { useRef, useState } from 'react';
import { motion } from 'framer-motion';

interface Props { videoBase64: string; storyTitle: string; clipCount: number; genre: string; }

export default function FinalPlayer({ videoBase64, storyTitle, clipCount, genre }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [saved, setSaved] = useState(false);
  const videoSrc = `data:video/mp4;base64,${videoBase64}`;

  const handleDownload = () => {
    try {
      // Decode Base64 to real binary array to prevent browser Data URI length truncation
      const byteCharacters = atob(videoBase64);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      const blob = new Blob([byteArray], { type: 'video/mp4' });
      
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `cinematic-ai-film-${Date.now()}.mp4`;
      document.body.appendChild(a);
      a.click();
      
      // Cleanup
      setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(blobUrl);
      }, 2000);
    } catch (e) {
      alert('Error saving video. Please verify there is enough memory.');
      console.error(e);
    }
  };

  const handleSave = () => {
    try {
      const existing = JSON.parse(localStorage.getItem('stf-library') || '[]');
      existing.unshift({ id: Date.now(), title: storyTitle, genre, clipCount, date: new Date().toISOString(), src: videoSrc });
      localStorage.setItem('stf-library', JSON.stringify(existing.slice(0, 5))); // keep last 5
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch {
      alert('Could not save — video may be too large for browser storage. Use Download instead.');
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1 }}>

      {/* Section header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 32 }}>
        <div style={{ width: 2, height: 32, background: 'linear-gradient(to bottom, transparent, var(--accent-gold))' }} />
        <div>
          <p style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10, letterSpacing: '0.4em', textTransform: 'uppercase', color: 'var(--text-dim)' }}>Section IV</p>
          <h2 className="font-display gradient-text" style={{ fontSize: 28 }}>Your Film is Ready</h2>
        </div>
        <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
      </div>

      {/* Player card */}
      <div className="glass-card glow-gold" style={{ overflow: 'hidden', border: '1px solid rgba(246,224,94,0.2)' }}>

        {/* Video */}
        <div style={{ background: '#000' }}>
          <video ref={videoRef} src={videoSrc} controls style={{ width: '100%', aspectRatio: '16/9', maxHeight: '70vh', display: 'block' }} />
        </div>

        {/* Footer */}
        <div style={{ padding: 28 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 24, flexWrap: 'wrap' }}>

            {/* Metadata */}
            <div>
              <h3 className="font-display" style={{ fontSize: 18, color: 'var(--text-primary)', marginBottom: 6 }}>
                {storyTitle.slice(0, 80)}{storyTitle.length > 80 ? '...' : ''}
              </h3>
              <div style={{ display: 'flex', gap: 20 }}>
                <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 11, color: 'var(--text-dim)' }}>{clipCount} clips merged</span>
                <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 11, color: 'var(--text-dim)' }}>{genre}</span>
                <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 11, color: 'var(--text-dim)' }}>{new Date().toLocaleDateString()}</span>
              </div>
            </div>

            {/* Actions */}
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <motion.button onClick={handleDownload}
                whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                style={{ padding: '12px 28px', borderRadius: 12, background: 'linear-gradient(135deg, #f6e05e, #d69e2e)', color: '#0d1220', fontFamily: 'Playfair Display, serif', fontWeight: 700, fontSize: 14, border: 'none', cursor: 'pointer' }}>
                ↓ Download Film
              </motion.button>

              <motion.button onClick={handleSave}
                whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                style={{ padding: '12px 28px', borderRadius: 12, border: `1px solid ${saved ? '#68d391' : 'var(--border-accent)'}`, background: saved ? 'rgba(104,211,145,0.08)' : 'transparent', color: saved ? '#68d391' : 'var(--accent-blue)', fontFamily: 'JetBrains Mono, monospace', fontSize: 12, letterSpacing: '0.05em', cursor: 'pointer', transition: 'all 0.3s' }}>
                {saved ? '✓ Saved to Library' : '⊞ Save to Library'}
              </motion.button>
            </div>
          </div>

          <p style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: 'var(--text-dim)', marginTop: 20 }}>
            💡 Download saves the MP4 to your computer. Save to Library keeps it in your browser (last 5 films stored). For large films, use Download.
          </p>
        </div>
      </div>
    </motion.div>
  );
}
