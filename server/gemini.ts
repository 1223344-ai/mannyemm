import { GoogleGenAI } from '@google/genai';

/**
 * Shared server-side Gemini client for text, multimodal, and streaming chat.
 */
export const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

/**
 * Dedicated v1beta Gemini client for TTS (gemini-3.8-flash-lite-tts)
 * and audio transcription (gemini-3.5-transcribe).
 */
export const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});
