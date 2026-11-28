'use client';

import { Capacitor } from '@capacitor/core';
import type { AppLanguage } from '@/lib/schemas/common';

/**
 * Phone-native voice for the Android / iOS app: the phone's own speech recogniser (Google on
 * Android, Apple on iOS) and its own text-to-speech voices. Both understand Hindi, Hinglish and
 * Indian English far better than a WebView, and the Android WebView has no speech synthesis at all.
 */

export function isNativeApp(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

/** Recogniser / voice locale. Hinglish speakers are best served by the Hindi (India) model. */
export function nativeLocale(lang: AppLanguage): 'en-IN' | 'hi-IN' {
  return lang === 'en' ? 'en-IN' : 'hi-IN';
}

export class NativeVoiceUnavailable extends Error {}

// Loaded on first use: the plugins touch `window` at import time, which would break prerendering.
const recognizer = async () => (await import('@capacitor-community/speech-recognition')).SpeechRecognition;
const voice = async () => (await import('@capacitor-community/text-to-speech')).TextToSpeech;

/** Ask for microphone / speech permission once; true when listening is allowed. */
async function ensureListenPermission(): Promise<boolean> {
  const SpeechRecognition = await recognizer();
  const { available } = await SpeechRecognition.available();
  if (!available) return false;
  let status = await SpeechRecognition.checkPermissions();
  if (status.speechRecognition !== 'granted') status = await SpeechRecognition.requestPermissions();
  return status.speechRecognition === 'granted';
}

/**
 * Listen until the person stops talking (or `stopListening` is called) and return the best
 * transcript ('' when nothing was understood). Throws NativeVoiceUnavailable when the phone has no
 * recogniser or permission was refused, so the caller can fall back to recording + server STT.
 */
export async function listenOnce(lang: AppLanguage): Promise<string> {
  if (!isNativeApp() || !(await ensureListenPermission())) throw new NativeVoiceUnavailable();
  try {
    const SpeechRecognition = await recognizer();
    const res = await SpeechRecognition.start({
      language: nativeLocale(lang),
      maxResults: 1,
      partialResults: false,
      popup: false,
    });
    return (res.matches?.[0] ?? '').replace(/\s+/g, ' ').trim();
  } catch {
    // "No match" / timeout: treat as not understood rather than an error.
    return '';
  }
}

export async function stopListening(): Promise<void> {
  try {
    await (await recognizer()).stop();
  } catch {
    /* already stopped */
  }
}

/** Speak with the phone's own voice (natural Google / Apple voices); resolves when finished. */
export async function speakNative(text: string, lang: AppLanguage): Promise<void> {
  await (
    await voice()
  ).speak({
    text,
    lang: nativeLocale(lang),
    rate: 0.92,
    pitch: 1.0,
    volume: 1.0,
    category: 'playback',
    queueStrategy: 0,
  });
}

export async function stopSpeakingNative(): Promise<void> {
  try {
    if (!isNativeApp()) return;
    await (await voice()).stop();
  } catch {
    /* nothing playing */
  }
}
