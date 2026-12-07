import { ImageResponse } from 'next/og';

export async function GET(request: Request) {
  const raw = new URL(request.url).searchParams.get('title') || 'Your next chapter starts here.';
  const title = raw.replace(/[^\x20-\x7E]/g, '').slice(0, 110) || 'Your next chapter starts here.';
  return new ImageResponse(<div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: '100%', height: '100%', padding: '68px', background: '#f1f6fd', color: '#152840', position: 'relative' }}>
    <div style={{ display: 'flex', position: 'absolute', width: 780, height: 780, borderRadius: '50%', background: '#deecff', right: -180, bottom: -500 }}/>
    <div style={{ display: 'flex', fontSize: 43, fontWeight: 700 }}>Scho<span style={{ color: '#2585f5' }}>aid ↗</span></div>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}><div style={{ display: 'flex', fontSize: title.length > 65 ? 52 : 66, lineHeight: 1.1, fontWeight: 700, letterSpacing: '-2px' }}>{title}</div>
      <div style={{ display: 'flex', fontSize: 25, color: '#61758e' }}>Scholarships. Clear guidance. Your next step.</div></div>
    <div style={{ display: 'flex', fontSize: 20, color: '#2585f5' }}>Discover your next opportunity</div>
  </div>, { width: 1200, height: 630, headers: { 'Cache-Control': 'public, max-age=86400' } });
}
