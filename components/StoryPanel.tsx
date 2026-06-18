'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import type { ParsedStory } from '@/lib/types';

export default function StoryPanel({ story }: { story: ParsedStory }) {
  const [expanded, setExpanded] = useState<number | null>(null);

  return (
    <div>
      <SectionHeader num="I" title="Story Intelligence" accent="var(--accent-blue)" />

      {/* Badges */}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 32 }}>
        {[
          { label: 'Genre', value: story.genre, color: 'var(--accent-blue)' },
          { label: 'Setting', value: story.setting, color: 'var(--accent-gold)' },
          { label: 'Scenes', value: `${story.scenes.length} scenes`, color: 'var(--accent-rose)' },
        ].map(b => (
          <div key={b.label} style={{ padding: '6px 14px', borderRadius: 999, border: `1px solid ${b.color}30`, background: `${b.color}08`, display: 'flex', gap: 8, alignItems: 'center' }}>
            <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: 'var(--text-dim)' }}>{b.label}:</span>
            <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: b.color }}>{b.value}</span>
          </div>
        ))}
      </div>

      {/* Polished narrative */}
      <div className="glass-card" style={{ padding: 32, marginBottom: 32 }}>
        <p style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10, letterSpacing: '0.3em', textTransform: 'uppercase', color: 'var(--text-dim)', marginBottom: 16 }}>Cinematic Narrative</p>
        <p className="font-display" style={{ fontSize: 17, lineHeight: 1.9, fontStyle: 'italic', color: 'var(--text-primary)', opacity: 0.88 }}>{story.polished_narrative}</p>
      </div>

      {/* Character cards */}
      <div style={{ marginBottom: 32 }}>
        <p style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10, letterSpacing: '0.3em', textTransform: 'uppercase', color: 'var(--accent-rose)', marginBottom: 16 }}>
          ⚠ Character Lock — injected into every scene prompt
        </p>
        <div style={{ display: 'flex', gap: 16, overflowX: 'auto', paddingBottom: 16 }}>
          {story.characters.map((c, i) => (
            <div key={i} className="glass-card" style={{ flexShrink: 0, width: 280, padding: 20, border: '1px solid rgba(252,129,129,0.2)' }}>
              <p className="font-display" style={{ fontSize: 15, fontWeight: 700, color: 'var(--accent-rose)', marginBottom: 8 }}>{c.name}</p>
              <p style={{ fontSize: 13, lineHeight: 1.6, color: 'var(--text-muted)', marginBottom: 12 }}>{c.physical_description}</p>
              <p style={{ fontSize: 12, color: 'var(--text-dim)', marginBottom: 6 }}><strong style={{ color: 'var(--text-muted)' }}>Clothing:</strong> {c.clothing}</p>
              {c.distinctive_features && <p style={{ fontSize: 12, color: 'var(--text-dim)' }}><strong style={{ color: 'var(--text-muted)' }}>Marks:</strong> {c.distinctive_features}</p>}
            </div>
          ))}
        </div>
      </div>

      {/* Scene list */}
      <div className="glass-card" style={{ overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)' }}>
          <p style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10, letterSpacing: '0.3em', textTransform: 'uppercase', color: 'var(--accent-blue)' }}>{story.scenes.length} Scenes</p>
        </div>
        {story.scenes.map(scene => (
          <div key={scene.scene_number} style={{ borderBottom: '1px solid var(--border)' }}>
            <button onClick={() => setExpanded(expanded === scene.scene_number ? null : scene.scene_number)}
              style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', background: 'transparent', border: 'none', cursor: 'pointer', textAlign: 'left', transition: 'background 0.2s' }}
              onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.02)'}
              onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 12, color: 'var(--accent-blue)', minWidth: 24 }}>{String(scene.scene_number).padStart(2,'0')}</span>
                <span style={{ fontSize: 14, color: 'var(--text-primary)' }}>{scene.title}</span>
                <span style={{ fontSize: 11, padding: '2px 10px', borderRadius: 999, background: 'var(--bg-primary)', color: 'var(--text-muted)', border: '1px solid var(--border)' }}>{scene.emotional_beat}</span>
              </div>
              <span style={{ color: 'var(--text-dim)', fontSize: 12 }}>{expanded === scene.scene_number ? '▲' : '▼'}</span>
            </button>
            {expanded === scene.scene_number && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }}
                style={{ padding: '0 20px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
                <p style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.7 }}>{scene.description}</p>
                {[
                  { label: 'IMAGE PROMPT', content: scene.image_prompt, color: 'var(--accent-blue)' },
                  { label: 'VIDEO PROMPT', content: scene.video_prompt, color: 'var(--accent-gold)' },
                ].map(block => (
                  <div key={block.label} style={{ background: 'var(--bg-primary)', borderRadius: 8, padding: 16, border: '1px solid var(--border)' }}>
                    <p style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: block.color, marginBottom: 8 }}>{block.label}</p>
                    <p style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 11, color: 'var(--text-dim)', lineHeight: 1.7 }}>{block.content}</p>
                  </div>
                ))}
              </motion.div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function SectionHeader({ num, title, accent }: { num: string; title: string; accent: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 32 }}>
      <div style={{ width: 2, height: 32, background: `linear-gradient(to bottom, transparent, ${accent})` }} />
      <div>
        <p style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10, letterSpacing: '0.4em', textTransform: 'uppercase', color: 'var(--text-dim)' }}>Section {num}</p>
        <h2 className="font-display" style={{ fontSize: 24, color: accent }}>{title}</h2>
      </div>
      <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
    </div>
  );
}
