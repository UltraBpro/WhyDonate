'use client';

import { useEffect, useState } from 'react';
import { formatAmount, type Donation } from '@/lib/donations';
import { createSeenTracker } from '@/lib/overlay-queue';

const POLL_MS = 1500;
const VISIBLE_MS = 6000;
const SLIDE_OUT_MS = 400;
const CHIME_START_MS = 2000;
const CHIME_MAX_MS = 15000;
// The server may spend up to ~16 s on its two providers before giving up.
const TTS_FETCH_MS = 20000;
const SPEECH_MAX_MS = 60000;

type Phase = 'hidden' | 'in' | 'out';

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// Resolves when the audio ends, errors, fails to start, or hits the safety timeout.
// Resolves false only when playback errored or was blocked.
// `startMs` (optional) gives up if playback has not actually started by then.
function playAudio(audio: HTMLAudioElement, maxMs: number, startMs?: number): Promise<boolean> {
  return new Promise((resolve) => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    const finish = (ok: boolean) => {
      timers.forEach(clearTimeout);
      audio.pause();
      resolve(ok);
    };
    // `paused` turns false as soon as play() is called, so track real playback instead.
    let started = false;
    audio.addEventListener('playing', () => { started = true; }, { once: true });
    audio.addEventListener('ended', () => finish(true), { once: true });
    audio.addEventListener('error', () => finish(false), { once: true });
    timers.push(setTimeout(() => finish(true), maxMs));
    if (startMs !== undefined) {
      timers.push(setTimeout(() => { if (!started) finish(false); }, startMs));
    }
    audio.play().catch(() => finish(false));
  });
}

async function playChime(): Promise<void> {
  const chime = new Audio('/obs/notification.mp3');
  chime.volume = 0.8;
  await playAudio(chime, CHIME_MAX_MS, CHIME_START_MS);
}

async function playServerVoice(text: string): Promise<void> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TTS_FETCH_MS);
  let url: string;
  try {
    const res = await fetch('/api/tts?text=' + encodeURIComponent(text), { signal: controller.signal });
    if (!res.ok) throw new Error('TTS responded ' + res.status);
    url = URL.createObjectURL(await res.blob());
  } finally {
    clearTimeout(timer);
  }
  try {
    const voice = new Audio(url);
    voice.volume = 0.95;
    if (!(await playAudio(voice, SPEECH_MAX_MS))) throw new Error('TTS playback failed');
  } finally {
    URL.revokeObjectURL(url);
  }
}

function speakWithBrowser(text: string): Promise<void> {
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window)) return resolve();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'vi-VN';
    const safety = setTimeout(() => {
      window.speechSynthesis.cancel();
      resolve();
    }, SPEECH_MAX_MS);
    const done = () => { clearTimeout(safety); resolve(); };
    utterance.onend = done;
    utterance.onerror = done;
    window.speechSynthesis.speak(utterance);
  });
}

async function speak(text: string): Promise<void> {
  try {
    await playServerVoice(text);
  } catch (err) {
    console.warn('Server voice failed, falling back to speechSynthesis', err);
    await speakWithBrowser(text);
  }
}

async function announce(d: Donation): Promise<void> {
  await playChime();
  const text = d.message.trim();
  if (text) await speak(text);
}

export default function ObsOverlay() {
  const [current, setCurrent] = useState<Donation | null>(null);
  const [phase, setPhase] = useState<Phase>('hidden');

  useEffect(() => {
    let stopped = false;
    let running = false;
    let polling = false;
    let seeded = false;
    const tracker = createSeenTracker();
    const queue: Donation[] = [];

    async function show(d: Donation) {
      setCurrent(d);
      setPhase('in');
      const card = (async () => {
        await sleep(VISIBLE_MS);
        setPhase('out');
        await sleep(SLIDE_OUT_MS);
        setPhase('hidden');
      })();
      const sound = announce(d).catch((err) => console.warn('Announcement failed', err));
      await Promise.all([card, sound]);
    }

    async function pump() {
      if (running) return;
      running = true;
      while (!stopped && queue.length > 0) {
        await show(queue.shift()!);
      }
      running = false;
    }

    async function poll() {
      if (polling) return;
      polling = true;
      try {
        const res = await fetch('/api/donations', { cache: 'no-store' });
        if (!res.ok) return;
        const list: unknown = await res.json();
        if (!Array.isArray(list) || stopped) return;
        if (!seeded) {
          tracker.seed(list as Donation[]);
          seeded = true;
          return;
        }
        queue.push(...tracker.takeNew(list as Donation[]));
        void pump();
      } catch (err) {
        console.error('poll error', err);
      } finally {
        polling = false;
      }
    }

    void poll();
    const interval = setInterval(poll, POLL_MS);
    return () => {
      stopped = true;
      clearInterval(interval);
    };
  }, []);

  return (
    <>
      <style>{`
        html, body { background: transparent !important; margin: 0; height: 100%; font-family: Inter, system-ui, Arial, sans-serif; }
        .obs-notif { position: fixed; left: 50%; transform: translateX(-50%); bottom: 10%; min-width: 360px; max-width: 720px; background: rgba(11,18,32,0.92); color: #ffffff; padding: 18px; border-radius: 12px; box-shadow: 0 10px 30px rgba(2,6,23,0.6); display: flex; gap: 12px; align-items: center; opacity: 0; pointer-events: none; }
        .obs-notif.obs-in { animation: obs-slide-in 0.6s forwards; pointer-events: auto; }
        .obs-notif.obs-out { animation: obs-slide-out 0.4s forwards; pointer-events: auto; }
        .obs-avatar { width: 56px; height: 56px; border-radius: 8px; background: linear-gradient(135deg,#111827,#1f2937); display: flex; align-items: center; justify-content: center; font-weight: 700; }
        .obs-body { flex: 1; }
        .obs-name { font-weight: 700; font-size: 18px; }
        .obs-msg { font-size: 14px; color: #d1d5db; margin-top: 6px; }
        .obs-amount { background: linear-gradient(90deg,#16a34a,#059669); padding: 6px 10px; border-radius: 999px; font-weight: 700; }
        @keyframes obs-slide-in { 0% { transform: translate(-50%,20px); opacity: 0 } 20% { opacity: 1 } 100% { transform: translate(-50%,0); opacity: 1 } }
        @keyframes obs-slide-out { from { transform: translate(-50%,0); opacity: 1 } to { transform: translate(-50%,20px); opacity: 0 } }
      `}</style>
      <div
        className={`obs-notif${phase === 'in' ? ' obs-in' : phase === 'out' ? ' obs-out' : ''}`}
        role="status"
        aria-live="polite"
      >
        <div className="obs-avatar">❤</div>
        <div className="obs-body">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div className="obs-name">{current?.name || 'Supporter'}</div>
            <div className="obs-amount">{current && current.amount > 0 ? formatAmount(current.amount) : '$0'}</div>
          </div>
          <div className="obs-msg">{current?.message ?? ''}</div>
        </div>
      </div>
    </>
  );
}
