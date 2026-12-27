import {
  BEHAVIOR_STYLE_META,
  type AttachmentCategory,
  type BehaviorStyle,
  type ChatMode,
  type ChatSession,
  type MemoryNote,
  type ThemeMode,
} from '../types/chat';

export const MAX_IMAGE_VIDEO_SIZE_BYTES = 12 * 1024 * 1024; // 12 MB (~16 MB base64)
export const MAX_DOC_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB (~13.5 MB base64)

const IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'heic', 'heif']);
const VIDEO_EXTS = new Set(['mp4', 'webm', 'mov', 'm4v', 'avi', 'mkv']);
const PDF_EXTS = new Set(['pdf']);
const OFFICE_EXTS = new Set(['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'csv']);
const TEXT_EXTS = new Set([
  'txt',
  'md',
  'json',
  'xml',
  'yml',
  'yaml',
  'ts',
  'tsx',
  'js',
  'jsx',
  'py',
  'css',
  'html',
]);

export function getFileExtension(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot >= 0 ? name.slice(dot + 1).toLowerCase() : '';
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 Б';
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1).replace('.0', '')} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.0', '')} МБ`;
}

export function validateAttachment(file: {
  name: string;
  type: string;
  size: number;
}): { ok: true; category: AttachmentCategory } | { ok: false; error: string } {
  const mime = (file.type || '').toLowerCase();
  const ext = getFileExtension(file.name || '');

  let category: AttachmentCategory | null = null;
  if (mime.startsWith('image/') || IMAGE_EXTS.has(ext)) {
    category = 'image';
  } else if (mime.startsWith('video/') || VIDEO_EXTS.has(ext)) {
    category = 'video';
  } else if (mime === 'application/pdf' || PDF_EXTS.has(ext)) {
    category = 'pdf';
  } else if (
    OFFICE_EXTS.has(ext) ||
    mime.includes('wordprocessingml') ||
    mime.includes('msword') ||
    mime.includes('spreadsheetml') ||
    mime.includes('ms-excel') ||
    mime.includes('presentationml') ||
    mime.includes('ms-powerpoint') ||
    mime === 'text/csv'
  ) {
    category = 'office';
  } else if (mime.startsWith('text/') || TEXT_EXTS.has(ext)) {
    category = 'text';
  }

  if (!category) {
    return {
      ok: false,
      error:
        'Этот формат файла не поддерживается. Можно загружать фото, видео, PDF, Word, Excel, PowerPoint или текстовые файлы.',
    };
  }

  const limit = category === 'image' || category === 'video' ? MAX_IMAGE_VIDEO_SIZE_BYTES : MAX_DOC_SIZE_BYTES;
  if (file.size > limit) {
    const mb = Math.round(limit / (1024 * 1024));
    return {
      ok: false,
      error: `Файл слишком большой. Пожалуйста, выберите файл размером до ${mb} МБ.`,
    };
  }

  return { ok: true, category };
}

/**
 * Converts any upstream/runtime error into warm, plain-language Russian copy
 * with zero HTTP status codes, stack traces, or technical identifiers.
 */
export function toFriendlyErrorMessage(input: unknown): string {
  const raw =
    typeof input === 'string'
      ? input
      : input instanceof Error
        ? input.message
        : '';
  const lower = raw.toLowerCase();

  if (
    lower.includes('429') ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit') ||
    lower.includes('слишком много запросов')
  ) {
    return 'Слишком много запросов подряд. Подождите несколько секунд и попробуйте снова.';
  }

  if (
    lower.includes('401') ||
    lower.includes('403') ||
    lower.includes('permission_denied') ||
    lower.includes('api_key') ||
    lower.includes('api key') ||
    lower.includes('unauthorized') ||
    lower.includes('недоступен')
  ) {
    return 'Сервис временно недоступен. Попробуйте повторить запрос чуть позже.';
  }

  if (
    lower.includes('network') ||
    lower.includes('failed to fetch') ||
    lower.includes('fetch') ||
    lower.includes('offline') ||
    lower.includes('timeout') ||
    lower.includes('econn') ||
    lower.includes('соединение')
  ) {
    return 'Не удалось связаться с сервисом. Проверьте подключение к интернету и попробуйте снова.';
  }

  if (
    lower.includes('payload') ||
    lower.includes('413') ||
    lower.includes('too large') ||
    lower.includes('слишком большой')
  ) {
    return 'Файл слишком большой. Попробуйте отправить файл меньшего размера.';
  }

  if (
    lower.includes('notallowed') ||
    lower.includes('permission') ||
    lower.includes('микрофон')
  ) {
    return 'Доступ к микрофону закрыт. Разрешите его в настройках браузера и попробуйте снова.';
  }

  if (
    lower.includes('500') ||
    lower.includes('502') ||
    lower.includes('503') ||
    lower.includes('504') ||
    lower.includes('internal') ||
    lower.includes('server error') ||
    lower.includes('exception') ||
    lower.includes('syntaxerror') ||
    lower.includes('typeerror') ||
    lower.includes('{')
  ) {
    return 'Что-то пошло не так. Попробуйте отправить сообщение ещё раз через мгновение.';
  }

  // Pass through already clean, code-free Russian messages
  const hasCyrillic = /[а-яё]/i.test(raw);
  const hasTechNoise = /\b\d{3}\b|error|http|json|null|undefined|stack|code/i.test(raw);
  if (hasCyrillic && !hasTechNoise && raw.trim().length > 0 && raw.trim().length < 220) {
    return raw.trim();
  }

  return 'Не удалось завершить запрос. Попробуйте ещё раз чуть позже.';
}

/**
 * Filters chats by title or message content, keeping pinned key chats first,
 * then sorting by most recently updated.
 */
export function filterAndSortChats(
  chats: ChatSession[],
  query: string,
): ChatSession[] {
  const q = query.trim().toLowerCase();
  const filtered = q
    ? chats.filter((chat) => {
        if (chat.title.toLowerCase().includes(q)) return true;
        return chat.messages.some((m) => m.content.toLowerCase().includes(q));
      })
    : chats;

  return [...filtered].sort((a, b) => {
    if (a.pinned !== b.pinned) {
      return a.pinned ? -1 : 1;
    }
    return b.updatedAt - a.updatedAt;
  });
}

export function buildSystemInstruction(options: {
  mode: ChatMode;
  style: BehaviorStyle;
  customInstruction: string;
  memoryEnabled: boolean;
  memoryNotes: MemoryNote[];
}): string {
  const parts: string[] = [
    'Ты MannyGPT — быстрый, тактичный и внимательный ИИ-помощник. Отвечай на русском языке (если пользователь явно не просит другой язык).',
  ];

  const modeNote =
    options.mode === 'fast'
      ? 'Режим: Быстрая. Давай чёткий и быстрый ответ без лишних вступлений.'
      : options.mode === 'deep'
        ? 'Режим: Глубокий анализ. Разбирай задачу всесторонне, проверяй допущения, приводи структуру и взвешенные выводы.'
        : 'Режим: Умная. Подбирай оптимальный баланс глубины, точности и ясности.';
  parts.push(modeNote);

  const styleMeta = BEHAVIOR_STYLE_META[options.style] || BEHAVIOR_STYLE_META.balanced;
  parts.push(`Стиль поведения (${styleMeta.label}): ${styleMeta.instruction}`);

  if (options.customInstruction.trim()) {
    parts.push(`Дополнительные пожелания пользователя: ${options.customInstruction.trim()}`);
  }

  if (options.memoryEnabled && options.memoryNotes.length > 0) {
    const formatted = options.memoryNotes
      .slice(0, 20)
      .map((n) => `- ${n.text}`)
      .join('\n');
    parts.push(
      `Память о мышлении и предпочтениях пользователя (учитывай естественно, не перечисляя её вслух без причины):\n${formatted}`,
    );
  }

  return parts.join('\n\n');
}

export function createChatTitle(firstPrompt: string): string {
  const cleaned = firstPrompt.replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'Новый диалог';
  if (cleaned.length <= 46) return cleaned;
  const sliced = cleaned.slice(0, 46);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > 24 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

export function formatChatAsMarkdown(chat: ChatSession): string {
  const dateStr = new Date(chat.updatedAt).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const lines: string[] = [
    `# ${chat.title}`,
    '',
    `*MannyGPT · ${dateStr}*`,
    '',
    '---',
    '',
  ];

  for (const msg of chat.messages) {
    const roleLabel = msg.role === 'user' ? 'Вы' : 'MannyGPT';
    lines.push(`### ${roleLabel}`);
    lines.push('');
    lines.push(msg.content);
    lines.push('');
  }

  return lines.join('\n');
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatChatAsHtml(chat: ChatSession, theme: ThemeMode): string {
  const isDark = theme === 'dark';
  const bg = isDark ? '#090f17' : '#f5f7fb';
  const card = isDark ? '#0f1723' : '#ffffff';
  const border = isDark ? '#1e2c3f' : '#d9e1ec';
  const text = isDark ? '#f1f5f9' : '#0f1824';
  const muted = isDark ? '#8fa1b6' : '#56677c';
  const accent = isDark ? '#d8ae5e' : '#185745';
  const dateStr = new Date(chat.updatedAt).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const blocks = chat.messages
    .map((m) => {
      const label = m.role === 'user' ? 'Вы' : 'MannyGPT';
      const content = escapeHtml(m.content).replace(/\n/g, '<br/>');
      return `<article style="padding:18px 20px;border:1px solid ${border};background:${card};border-radius:14px;margin-bottom:14px;">
  <div style="font-size:12px;color:${m.role === 'assistant' ? accent : muted};font-weight:600;margin-bottom:8px;">${label}</div>
  <div style="font-size:15px;line-height:1.65;color:${text};">${content}</div>
</article>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escapeHtml(chat.title)} — MannyGPT</title>
</head>
<body style="margin:0;padding:40px 20px;background:${bg};color:${text};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <main style="max-width:740px;margin:0 auto;">
    <header style="margin-bottom:28px;">
      <div style="font-size:13px;color:${accent};font-weight:600;margin-bottom:8px;">MannyGPT</div>
      <h1 style="font-size:28px;margin:0 0 8px 0;line-height:1.25;">${escapeHtml(chat.title)}</h1>
      <div style="font-size:13px;color:${muted};">${escapeHtml(dateStr)}</div>
    </header>
    ${blocks}
  </main>
</body>
</html>`;
}

export function formatShortTime(ts: number): string {
  return new Date(ts).toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatRelativeDay(ts: number): string {
  const now = new Date();
  const d = new Date(ts);
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startD = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((startToday - startD) / (24 * 60 * 60 * 1000));
  if (diffDays === 0) return 'Сегодня';
  if (diffDays === 1) return 'Вчера';
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
}

export function pluralizeMessages(count: number): string {
  const abs = Math.abs(count) % 100;
  const last = abs % 10;
  if (abs >= 11 && abs <= 19) return `${count} сообщений`;
  if (last === 1) return `${count} сообщение`;
  if (last >= 2 && last <= 4) return `${count} сообщения`;
  return `${count} сообщений`;
}

export function buildTelegramShareUrl(shareUrl: string, title: string): string {
  const safeUrl = /^https?:\/\//i.test(shareUrl) ? shareUrl : '';
  const text = `Посмотрите диалог в MannyGPT: ${title}`;
  return `https://t.me/share/url?url=${encodeURIComponent(safeUrl)}&text=${encodeURIComponent(text)}`;
}

export function generateId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
