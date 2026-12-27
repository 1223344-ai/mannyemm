export type ThemeMode = 'dark' | 'light';

export type ChatMode = 'fast' | 'smart' | 'deep';

export type BehaviorStyle =
  | 'balanced'
  | 'concise'
  | 'friendly'
  | 'expert'
  | 'creative';

export type AttachmentCategory = 'image' | 'video' | 'pdf' | 'office' | 'text';

export interface AttachmentItem {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  category: AttachmentCategory;
  /** Data URL for local preview and base64 upload; not persisted in localStorage for large files */
  base64Data?: string;
  previewUrl?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  thought?: string;
  mode?: ChatMode;
  createdAt: number;
  attachments?: AttachmentItem[];
  isError?: boolean;
  isStreaming?: boolean;
}

export interface ChatSession {
  id: string;
  title: string;
  pinned: boolean;
  mode: ChatMode;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
}

export interface SavedAnswer {
  id: string;
  chatId: string;
  chatTitle: string;
  messageId: string;
  content: string;
  savedAt: number;
}

export interface MemoryNote {
  id: string;
  text: string;
  createdAt: number;
}

export interface PublishedSnapshot {
  id: string;
  title: string;
  messages: Array<{
    role: 'user' | 'assistant';
    content: string;
    createdAt: number;
  }>;
  publishedAt: number;
  theme: ThemeMode;
}

export const CHAT_MODE_META: Record<
  ChatMode,
  { label: string; shortDesc: string }
> = {
  fast: {
    label: 'Быстрая',
    shortDesc: 'Мгновенные ответы для простых вопросов',
  },
  smart: {
    label: 'Умная',
    shortDesc: 'Баланс скорости, точности и логики',
  },
  deep: {
    label: 'Глубокий анализ',
    shortDesc: 'Развёрнутое рассуждение шаг за шагом',
  },
};

export const BEHAVIOR_STYLE_META: Record<
  BehaviorStyle,
  { label: string; desc: string; instruction: string }
> = {
  balanced: {
    label: 'Универсальный',
    desc: 'Спокойный, ясный и полезный стиль на каждый день',
    instruction:
      'Отвечай ясно, структурированно и естественно, без воды и лишней суеты.',
  },
  concise: {
    label: 'Краткий',
    desc: 'Сразу к сути: короткие тезисы и точные факты',
    instruction:
      'Отвечай максимально кратко и по делу. Используй короткие абзацы и маркированные списки.',
  },
  friendly: {
    label: 'Дружелюбный',
    desc: 'Тёплый, поддерживающий тон с лёгкой зимней атмосферой',
    instruction:
      'Общайся тепло, живо и доброжелательно, как умный и внимательный собеседник.',
  },
  expert: {
    label: 'Экспертный',
    desc: 'Глубокая структура, аргументация, риски и примеры',
    instruction:
      'Действуй как опытный специалист: выделяй ключевые предпосылки, давай точную аргументацию, примеры и практические выводы.',
  },
  creative: {
    label: 'Творческий',
    desc: 'Свежие идеи, выразительные формулировки и метафоры',
    instruction:
      'Предлагай оригинальные идеи, яркие образы и нестандартные решения, сохраняя хороший вкус.',
  },
};
