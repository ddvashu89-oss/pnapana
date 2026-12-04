'use client';
import { useState } from 'react';
import { Leaf } from 'lucide-react';
import { useLanguage } from '@/lib/i18n/LanguageContext';

// Failed photos remain explicit placeholders, never unrelated stock plant photos.
export default function PlantPhoto({ src, name, eager = false }: { src?: string | null; name: string; eager?: boolean }) {
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const { language } = useLanguage();
  if (!src || failedSource === src) return <div role="img" aria-label={`${name}: ${language === 'hi' ? 'फ़ोटो उपलब्ध नहीं है' : 'photo unavailable'}`} style={{ width: '100%', height: '100%', minHeight: 200, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, background: 'var(--bg-secondary)', color: 'var(--text-secondary)' }}>
    <Leaf size={32} aria-hidden="true" /><span>{language === 'hi' ? 'फ़ोटो उपलब्ध नहीं है' : 'Photo unavailable'}</span>
  </div>;
  return <img src={src} alt={name} loading={eager ? 'eager' : 'lazy'} decoding="async" onError={() => setFailedSource(src)} />;
}
