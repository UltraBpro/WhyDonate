import { NextRequest, NextResponse } from 'next/server';
import { cleanSpeechText, edgeProvider, googleProvider, synthesizeWithFallback } from '@/lib/tts';

// msedge-tts needs Node (WebSocket via `ws`).
export const runtime = 'nodejs';
// Worst case is 8 s Edge + 8 s Google.
export const maxDuration = 30;

// GET /api/tts?text=...  ->  audio/mpeg (Vietnamese). Edge neural voice first, Google Translate second.
export async function GET(request: NextRequest) {
  const text = cleanSpeechText(new URL(request.url).searchParams.get('text') ?? '');
  if (!text) {
    return NextResponse.json({ success: false, error: 'Text required' }, { status: 400 });
  }

  const providers = process.env.TTS_SKIP_EDGE === '1' ? [googleProvider] : [edgeProvider, googleProvider];
  try {
    const { audio, provider, failures } = await synthesizeWithFallback(text, providers);
    if (failures.length > 0) {
      console.warn(`[tts] ${provider} used after failures`, failures);
    }
    return new NextResponse(Buffer.from(audio), {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'X-TTS-Provider': provider,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    console.error('[tts] all providers failed', err);
    return NextResponse.json({ success: false, error: 'TTS unavailable' }, { status: 502 });
  }
}
