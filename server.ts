import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { ai, audioAi } from './server/gemini.ts';
import { extractDocumentText } from './server/docParser.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

interface IncomingAttachment {
  id?: string;
  name: string;
  mimeType: string;
  category: 'image' | 'video' | 'pdf' | 'office' | 'text';
  base64Data: string;
}

interface IncomingMessage {
  role: 'user' | 'assistant';
  content: string;
  attachments?: IncomingAttachment[];
}

interface ChatRequestBody {
  messages: IncomingMessage[];
  mode?: 'fast' | 'smart' | 'deep';
  systemInstruction?: string;
}

const THINKING_LEVEL_MAP: Record<'fast' | 'smart' | 'deep', 'minimal' | 'medium' | 'high'> = {
  fast: 'minimal',
  smart: 'medium',
  deep: 'high',
};

function sanitizeBase64(dataUrlOrBase64: string): string {
  const commaIdx = dataUrlOrBase64.indexOf(',');
  if (dataUrlOrBase64.startsWith('data:') && commaIdx >= 0) {
    return dataUrlOrBase64.slice(commaIdx + 1);
  }
  return dataUrlOrBase64;
}

function classifyFriendlyError(err: unknown): { code: string; message: string; status: number } {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  const lower = raw.toLowerCase();

  if (!process.env.GEMINI_API_KEY || lower.includes('api_key') || lower.includes('api key')) {
    return {
      code: 'unavailable',
      message: 'Сервис сейчас временно недоступен. Попробуйте повторить запрос чуть позже.',
      status: 503,
    };
  }
  if (lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota') || lower.includes('rate')) {
    return {
      code: 'rate_limit',
      message: 'Слишком много запросов подряд. Подождите несколько секунд и попробуйте снова.',
      status: 429,
    };
  }
  if (lower.includes('403') || lower.includes('permission_denied')) {
    return {
      code: 'unavailable',
      message: 'Сервис временно ограничил доступ к этому запросу. Попробуйте немного позже.',
      status: 403,
    };
  }
  if (lower.includes('payload') || lower.includes('too large') || lower.includes('size')) {
    return {
      code: 'too_large',
      message: 'Файл оказался слишком большим для обработки. Попробуйте загрузить файл меньшего размера.',
      status: 413,
    };
  }
  if (lower.includes('timeout') || lower.includes('network') || lower.includes('econn')) {
    return {
      code: 'network',
      message: 'Соединение прервалось. Проверьте интернет и отправьте сообщение ещё раз.',
      status: 504,
    };
  }
  return {
    code: 'generic',
    message: 'Не удалось подготовить ответ. Попробуйте переформулировать вопрос или повторить чуть позже.',
    status: 500,
  };
}

function isAllowedMimeType(mime: string, category: IncomingAttachment['category']): boolean {
  const clean = (mime || '').toLowerCase();
  if (category === 'image') return clean.startsWith('image/');
  if (category === 'video') return clean.startsWith('video/');
  if (category === 'pdf') return clean === 'application/pdf';
  return true;
}

async function buildInputContentBlocks(
  msg: IncomingMessage,
): Promise<Array<Record<string, unknown>>> {
  const blocks: Array<Record<string, unknown>> = [];

  if (Array.isArray(msg.attachments)) {
    for (const att of msg.attachments.slice(0, 6)) {
      if (!att?.base64Data || !att?.name) continue;
      const cleanData = sanitizeBase64(att.base64Data);
      if (cleanData.length > 26_000_000) {
        throw new Error('Attachment payload too large');
      }

      if (att.category === 'image' && isAllowedMimeType(att.mimeType, 'image')) {
        blocks.push({
          type: 'image',
          mime_type: att.mimeType || 'image/jpeg',
          data: cleanData,
        });
      } else if (att.category === 'video' && isAllowedMimeType(att.mimeType, 'video')) {
        blocks.push({
          type: 'video',
          mime_type: att.mimeType || 'video/mp4',
          data: cleanData,
        });
      } else if (att.category === 'pdf') {
        blocks.push({
          type: 'document',
          mime_type: 'application/pdf',
          data: cleanData,
        });
      } else {
        try {
          const extracted = await extractDocumentText(att.name, att.mimeType, cleanData);
          blocks.push({
            type: 'text',
            text: `[Прикреплённый файл: ${att.name}]\n${extracted}`,
          });
        } catch {
          blocks.push({
            type: 'text',
            text: `[Прикреплённый файл: ${att.name} — содержимое не удалось прочитать полностью]`,
          });
        }
      }
    }
  }

  if (msg.content && msg.content.trim().length > 0) {
    blocks.push({ type: 'text', text: msg.content });
  } else if (blocks.length === 0) {
    blocks.push({ type: 'text', text: ' ' });
  }

  return blocks;
}

const app = express();
app.set('trust proxy', 1);

// Clean baseline security headers
app.use((_req: Request, res: Response, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'microphone=(self), camera=(), geolocation=()');
  next();
});

// Lightweight per-IP sliding-window rate limiter to protect API quota during traffic spikes
interface RateBucket {
  timestamps: number[];
}
const rateBuckets = new Map<string, RateBucket>();

function createRateLimiter(bucketName: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: () => void) => {
    const now = Date.now();
    const clientIp = (req.ip || req.socket.remoteAddress || 'unknown').slice(0, 64);
    const key = `${bucketName}:${clientIp}`;
    const bucket = rateBuckets.get(key) || { timestamps: [] };
    bucket.timestamps = bucket.timestamps.filter((t) => now - t < windowMs);

    if (bucket.timestamps.length >= maxRequests) {
      res.setHeader('Retry-After', String(Math.ceil(windowMs / 1000)));
      res.status(429).json({
        error: 'Слишком много запросов подряд. Подождите немного и попробуйте снова.',
      });
      return;
    }

    bucket.timestamps.push(now);
    rateBuckets.set(key, bucket);

    // Opportunistic memory cleanup when many unique visitors arrive
    if (rateBuckets.size > 4000) {
      for (const [k, v] of rateBuckets.entries()) {
        if (v.timestamps.every((t) => now - t >= windowMs)) {
          rateBuckets.delete(k);
        }
      }
    }
    next();
  };
}

const chatLimiter = createRateLimiter('chat', 20, 60_000);
const audioLimiter = createRateLimiter('audio', 15, 60_000);

app.use(express.json({ limit: '25mb' }));

// Convert Express JSON parser / payload-limit errors into friendly Russian JSON
app.use((err: any, _req: Request, res: Response, next: (e?: any) => void) => {
  if (!err) {
    next();
    return;
  }
  if (err.type === 'entity.too.large' || err.status === 413) {
    res.status(413).json({
      error: 'Файл слишком большой. Попробуйте загрузить фото или видео до 12 МБ, либо документ до 10 МБ.',
    });
    return;
  }
  if (err.type === 'entity.parse.failed' || err.status === 400) {
    res.status(400).json({
      error: 'Не удалось прочитать запрос. Попробуйте отправить сообщение ещё раз.',
    });
    return;
  }
  res.status(500).json({
    error: 'Что-то пошло не так. Попробуйте повторить запрос чуть позже.',
  });
});

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

app.post('/api/chat', chatLimiter, async (req: Request, res: Response) => {
  const body = req.body as Partial<ChatRequestBody>;
  if (!body || !Array.isArray(body.messages) || body.messages.length === 0) {
    res.status(400).json({ error: 'Напишите сообщение, чтобы начать диалог.' });
    return;
  }

  const mode: 'fast' | 'smart' | 'deep' =
    body.mode === 'fast' || body.mode === 'deep' ? body.mode : 'smart';
  const thinkingLevel = THINKING_LEVEL_MAP[mode];
  const systemInstruction =
    typeof body.systemInstruction === 'string' && body.systemInstruction.trim().length > 0
      ? body.systemInstruction.slice(0, 6000)
      : 'Ты MannyGPT — быстрый, внимательный и тёплый ИИ-помощник. Отвечай ясно и по-русски.';

  // Set SSE headers
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  let clientClosed = false;
  res.on('close', () => {
    if (!res.writableEnded) {
      clientClosed = true;
    }
  });

  const sendEvent = (event: string, data: Record<string, unknown>) => {
    if (clientClosed || res.writableEnded) return;
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  // Periodic heartbeat keeps proxy/mobile WebView SSE connections alive during deep thinking
  const heartbeat = setInterval(() => {
    if (clientClosed || res.writableEnded) {
      clearInterval(heartbeat);
      return;
    }
    res.write(': ping\n\n');
  }, 15_000);

  try {
    const recentMessages = body.messages.slice(-20);
    const inputTurns: Array<Record<string, unknown>> = [];

    for (let i = 0; i < recentMessages.length; i++) {
      const m = recentMessages[i];
      if (!m || (m.role !== 'user' && m.role !== 'assistant')) continue;

      if (m.role === 'user') {
        const contentBlocks = await buildInputContentBlocks(m);
        inputTurns.push({
          type: 'user_input',
          content: contentBlocks,
        });
      } else {
        const assistantText = String(m.content || '').trim();
        if (!assistantText) continue;
        inputTurns.push({
          type: 'model_output',
          content: [{ type: 'text', text: assistantText }],
        });
      }
    }

    if (inputTurns.length === 0) {
      sendEvent('error', {
        message: 'Не удалось прочитать сообщение. Попробуйте отправить его ещё раз.',
      });
      res.end();
      return;
    }

    const stream = await ai.interactions.create({
      model: 'gemini-helium',
      input: inputTurns as any,
      system_instruction: systemInstruction,
      generation_config: {
        thinking_level: thinkingLevel,
      },
      stream: true,
      store: false,
    });

    let emittedAnyText = false;

    for await (const event of stream) {
      if (clientClosed) break;

      if (event.event_type === 'step.delta') {
        const delta = (event as any).delta;
        if (!delta) continue;
        if (delta.type === 'text' && typeof delta.text === 'string' && delta.text.length > 0) {
          emittedAnyText = true;
          sendEvent('delta', { text: delta.text });
        } else if (delta.type === 'thought_summary' && typeof delta.content?.text === 'string') {
          sendEvent('thought', { text: delta.content.text });
        }
      } else if (event.event_type === 'step.start') {
        const step = (event as any).step;
        if (step?.type === 'thought' && Array.isArray(step.summary)) {
          const text = step.summary
            .filter((c: any) => c?.type === 'text' && typeof c.text === 'string')
            .map((c: any) => c.text)
            .join('');
          if (text) sendEvent('thought', { text });
        }
      } else if (event.event_type === 'interaction.completed') {
        const interaction = (event as any).interaction;
        if (!emittedAnyText && typeof interaction?.output_text === 'string' && interaction.output_text.length > 0) {
          emittedAnyText = true;
          sendEvent('delta', { text: interaction.output_text });
        }
        if (Array.isArray(interaction?.steps)) {
          for (const step of interaction.steps) {
            if (step?.type === 'thought' && Array.isArray(step.summary)) {
              const summaryText = step.summary
                .filter((c: any) => c?.type === 'text' && typeof c.text === 'string')
                .map((c: any) => c.text)
                .join('');
              if (summaryText) sendEvent('thought', { text: summaryText });
            } else if (!emittedAnyText && step?.type === 'model_output' && Array.isArray(step.content)) {
              const outText = step.content
                .filter((c: any) => c?.type === 'text' && typeof c.text === 'string')
                .map((c: any) => c.text)
                .join('');
              if (outText) {
                emittedAnyText = true;
                sendEvent('delta', { text: outText });
              }
            }
          }
        }
      }
    }

    sendEvent('done', { ok: true });
    if (!res.writableEnded) res.end();
  } catch (err) {
    const friendly = classifyFriendlyError(err);
    sendEvent('error', { message: friendly.message, code: friendly.code });
    if (!res.writableEnded) res.end();
  } finally {
    clearInterval(heartbeat);
  }
});

app.post('/api/tts', audioLimiter, async (req: Request, res: Response) => {
  try {
    const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!rawText) {
      res.status(400).json({ error: 'Нет текста для озвучки.' });
      return;
    }

    // Strip markdown symbols gently and trim to fast speech length
    const cleaned = rawText
      .replace(/```[\s\S]*?```/g, ' блок кода ')
      .replace(/[#*_`>~]/g, '')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 1400);

    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text: cleaned,
          annotations: [
            {
              type: 'speech_metadata',
              style: 'Warm, calm, natural Russian assistant voice',
            } as any,
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: 'ru-RU',
            voice: 'Kore',
          },
        ],
      } as any,
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({ error: 'Озвучка сейчас недоступна.' });
      return;
    }

    res.json({
      audioBase64: audio.data,
      mimeType: audio.mime_type || 'audio/wav',
    });
  } catch (err) {
    const friendly = classifyFriendlyError(err);
    res.status(friendly.status).json({ error: friendly.message });
  }
});

app.post('/api/transcribe', audioLimiter, async (req: Request, res: Response) => {
  try {
    const base64Audio = typeof req.body?.audioBase64 === 'string' ? sanitizeBase64(req.body.audioBase64) : '';
    const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType : 'audio/webm';
    if (!base64Audio) {
      res.status(400).json({ error: 'Запись пуста. Попробуйте сказать фразу ещё раз.' });
      return;
    }

    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.5-transcribe',
      input: [
        {
          type: 'audio',
          data: base64Audio,
          mime_type: mimeType,
        },
        {
          type: 'text',
          text: 'Transcribe this Russian speech accurately into clean text without commentary.',
        },
      ],
      store: false,
    });

    const text = (interaction.output_text || '').trim();
    res.json({ text });
  } catch (err) {
    const friendly = classifyFriendlyError(err);
    res.status(friendly.status).json({ error: friendly.message });
  }
});

async function startServer() {
  if (!IS_PROD) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    const indexPath = path.resolve(distPath, 'index.html');
    const cachedHtml = fs.existsSync(indexPath) ? fs.readFileSync(indexPath, 'utf8') : '';

    app.use(express.static(distPath, { index: false, maxAge: '1h' }));

    app.get('*', (req: Request, res: Response) => {
      if (!cachedHtml) {
        res.status(404).send('App not built');
        return;
      }

      // Telegram/social crawlers require absolute https:// URLs for og:image and og:url
      const envBase = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
      const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
      const rawProto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
      const safeProto = rawProto === 'http' || rawProto === 'https' ? rawProto : 'https';
      const safeHost = /^[a-zA-Z0-9.:-]+$/.test(rawHost) ? rawHost : '';
      const baseUrl = envBase && /^https?:\/\//i.test(envBase)
        ? envBase
        : safeHost
          ? `${safeProto}://${safeHost}`
          : '';

      if (!baseUrl) {
        res.type('html').send(cachedHtml);
        return;
      }

      const escapedBase = baseUrl.replace(/"/g, '&quot;');
      const localizedHtml = cachedHtml
        .replace(/content="\/og-image\.jpg"/g, `content="${escapedBase}/og-image.jpg"`)
        .replace(
          '</head>',
          `    <meta property="og:url" content="${escapedBase}/" />\n    <link rel="canonical" href="${escapedBase}/" />\n  </head>`,
        );
      res.type('html').send(localizedHtml);
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`MannyGPT server running on http://localhost:${PORT}`);
  });

  const shutdown = () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 5000).unref();
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
