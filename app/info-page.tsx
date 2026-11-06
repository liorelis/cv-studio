import type { ReactNode } from 'react';

const wrap = {
  minHeight: '100vh',
  background: '#F4F1FA',
  color: '#282634',
  fontFamily: 'Assistant, Arial, sans-serif',
  padding: '48px 20px',
} as const;
const card = {
  maxWidth: 760,
  margin: '0 auto',
  background: '#FFFFFF',
  borderRadius: 24,
  padding: '36px 40px',
  lineHeight: 1.7,
  fontSize: 17,
} as const;

/** Simple, readable information page in the site palette. */
export function InfoPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main dir="rtl" lang="he" style={wrap}>
      <article style={card}>
        <a href="/" style={{ color: '#5F5389', fontWeight: 600 }}>
          חזרה ל־CV Studio
        </a>
        <h1 style={{ fontSize: 34, margin: '18px 0 12px' }}>{title}</h1>
        {children}
      </article>
    </main>
  );
}
