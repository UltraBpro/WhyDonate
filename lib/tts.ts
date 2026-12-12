import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

export const TTS_MAX_CHARS = 500;
export const GOOGLE_CHUNK_MAX = 200;
export const EDGE_VOICE = 'vi-VN-HoaiMyNeural';
export const PROVIDER_TIMEOUT_MS = 8000;

export type TtsProvider = {
  name: string;
  synthesize(text: string, signal: AbortSignal): Promise<Uint8Array>;
};

export function cleanSpeechText(raw: string): string {
  const collapsed = raw.replace(/\s+/g, ' ').trim();
  return Array.from(collapsed).slice(0, TTS_MAX_CHARS).join('');
}

export function splitForGoogle(text: string, max = GOOGLE_CHUNK_MAX): string[] {
  const chunks: string[] = [];
  let current = '';
  let currentLen = 0;
  const flush = () => {
    if (current) chunks.push(current);
    current = '';
    currentLen = 0;
  };

  for (const word of text.split(/\s+/).filter(Boolean)) {
    const chars = Array.from(word);
    // Hard-cut any word longer than max into full-size pieces.
    while (chars.length > max) {
      flush();
      chunks.push(chars.splice(0, max).join(''));
    }
    if (chars.length === 0) continue;
    if (currentLen > 0 && currentLen + 1 + chars.length > max) flush();
    current = currentLen > 0 ? `${current} ${chars.join('')}` : chars.join('');
    currentLen += (currentLen > 0 ? 1 : 0) + chars.length;
  }
  flush();
  return chunks;
}

export async function synthesizeWithFallback(
  text: string,
  providers: TtsProvider[],
  timeoutMs = PROVIDER_TIMEOUT_MS,
): Promise<{ audio: Uint8Array; provider: string; failures: { provider: string; error: string }[] }> {
  const failures: { provider: string; error: string }[] = [];
  for (const provider of providers) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new Error('timeout')), timeoutMs);
    const aborted = new Promise<never>((_, reject) => {
      controller.signal.addEventListener('abort', () => reject(new Error('timeout')), { once: true });
    });
    try {
      const audio = await Promise.race([provider.synthesize(text, controller.signal), aborted]);
      if (!audio || audio.length === 0) throw new Error('empty audio');
      return { audio, provider: provider.name, failures };
    } catch (err) {
      failures.push({ provider: provider.name, error: err instanceof Error ? err.message : String(err) });
    } finally {
      clearTimeout(timer);
      controller.abort(); // release anything the provider still holds
    }
  }
  throw new Error(`All TTS providers failed (${failures.map((f) => `${f.provider}: ${f.error}`).join('; ')})`);
}

export const edgeProvider: TtsProvider = {
  name: 'edge',
  async synthesize(text, signal) {
    const tts = new MsEdgeTTS({ connectionTimeoutMs: PROVIDER_TIMEOUT_MS, synthesisTimeoutMs: PROVIDER_TIMEOUT_MS });
    const onAbort = () => tts.close();
    signal.addEventListener('abort', onAbort, { once: true });
    try {
      await tts.setMetadata(EDGE_VOICE, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
      const { audioStream } = await tts.toStream(text);
      const parts: Buffer[] = [];
      await new Promise<void>((resolve, reject) => {
        audioStream.on('data', (chunk: Buffer) => parts.push(chunk));
        audioStream.on('close', () => resolve());
        audioStream.on('error', reject);
      });
      return new Uint8Array(Buffer.concat(parts));
    } finally {
      signal.removeEventListener('abort', onAbort);
      tts.close();
    }
  },
};

export const googleProvider: TtsProvider = {
  name: 'google',
  async synthesize(text, signal) {
    const buffers: Uint8Array[] = [];
    for (const chunk of splitForGoogle(text)) {
      const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=vi&client=tw-ob&q=${encodeURIComponent(chunk)}`;
      const resp = await fetch(url, {
        signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0 Safari/537.36',
          Referer: 'https://translate.google.com/',
        },
      });
      if (!resp.ok) throw new Error(`Google TTS HTTP ${resp.status}`);
      buffers.push(new Uint8Array(await resp.arrayBuffer()));
    }
    const out = new Uint8Array(buffers.reduce((n, b) => n + b.length, 0));
    let offset = 0;
    for (const b of buffers) {
      out.set(b, offset);
      offset += b.length;
    }
    return out;
  },
};
