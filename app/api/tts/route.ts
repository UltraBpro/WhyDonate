import { NextRequest, NextResponse } from 'next/server';

// Simple server-side proxy to Google Translate TTS endpoint.
// GET /api/tts?text=...&lang=vi
// Note: This uses the unofficial translate_tts endpoint and is intended
// for demo/local use. For production, use Google Cloud Text-to-Speech.

export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url);
    const text = url.searchParams.get('text') || '';
    const lang = url.searchParams.get('lang') || 'vi';

    if (!text) {
      return NextResponse.json({ success: false, error: 'Text required' }, { status: 400 });
    }

    const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&tl=${encodeURIComponent(lang)}&client=tw-ob&q=${encodeURIComponent(text)}`;

    const resp = await fetch(ttsUrl, {
      headers: {
        // Set a common browser user-agent to improve success rate
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0 Safari/537.36',
        'Referer': 'https://translate.google.com/',
      },
    });

    if (!resp.ok) {
      const txt = await resp.text();
      return NextResponse.json({ success: false, error: 'TTS provider error', detail: txt }, { status: 502 });
    }

    const arrayBuffer = await resp.arrayBuffer();
    const headers = new Headers();
    headers.set('Content-Type', 'audio/mpeg');
    headers.set('Cache-Control', 'no-cache, no-store, must-revalidate');

    return new NextResponse(Buffer.from(arrayBuffer), { status: 200, headers });
  } catch (err) {
    return NextResponse.json({ success: false, error: 'Internal error' }, { status: 500 });
  }
}
