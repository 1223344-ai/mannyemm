import { useState } from 'react';
import { Check, Copy, Download, Link2, Send, Share2, X } from 'lucide-react';
import type { ChatSession, PublishedSnapshot, ThemeMode } from '../types/chat';
import {
  buildTelegramShareUrl,
  formatChatAsHtml,
  formatChatAsMarkdown,
  generateId,
  pluralizeMessages,
} from '../utils/chatHelpers';
import { copyTextSafely } from '../utils/clipboard';

interface PublishModalProps {
  open: boolean;
  chat: ChatSession | null;
  theme: ThemeMode;
  onClose: () => void;
  onSaveSnapshot: (snapshot: PublishedSnapshot) => void;
}

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function PublishModal({
  open,
  chat,
  theme,
  onClose,
  onSaveSnapshot,
}: PublishModalProps) {
  const [publishedUrl, setPublishedUrl] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedMd, setCopiedMd] = useState(false);

  if (!open || !chat) return null;

  const handlePublishSnapshot = () => {
    const id = generateId('pub');
    const snapshot: PublishedSnapshot = {
      id,
      title: chat.title,
      messages: chat.messages
        .filter((m) => !m.isError && m.content.trim())
        .map((m) => ({
          role: m.role,
          content: m.content,
          createdAt: m.createdAt,
        })),
      publishedAt: Date.now(),
      theme,
    };
    onSaveSnapshot(snapshot);
    const url = `${window.location.origin}${window.location.pathname}?share=${id}`;
    setPublishedUrl(url);
  };

  const handleCopyLink = async () => {
    if (!publishedUrl) return;
    const ok = await copyTextSafely(publishedUrl);
    if (ok) {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    }
  };

  const handleCopyMarkdown = async () => {
    const ok = await copyTextSafely(formatChatAsMarkdown(chat));
    if (ok) {
      setCopiedMd(true);
      setTimeout(() => setCopiedMd(false), 1800);
    }
  };

  const telegramShareUrl = buildTelegramShareUrl(
    publishedUrl || `${window.location.origin}${window.location.pathname}`,
    chat.title,
  );

  const slug = chat.title
    .toLowerCase()
    .replace(/[^a-zа-яё0-9]+/gi, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || 'mannygpt-chat';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="publish-modal-title"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-[#090f17]/60 backdrop-blur-[2px]"
      />
      <div className="relative z-10 w-full max-w-[480px] overflow-hidden rounded-2xl border border-[#d9e1ec] bg-white shadow-xl dark:border-[#1e2c3f] dark:bg-[#0f1723]">
        <div className="flex items-center justify-between border-b border-[#edf1f7] px-5 py-4 dark:border-[#182436]">
          <div className="flex items-center gap-2">
            <Share2 className="h-4 w-4 text-[#185745] dark:text-[#d8ae5e]" aria-hidden="true" />
            <h2
              id="publish-modal-title"
              className="text-base font-semibold text-[#0f1824] dark:text-[#f8fafc]"
            >
              Опубликовать диалог
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно публикации"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#56677c] hover:bg-[#eef2f8] dark:text-[#8fa1b6] dark:hover:bg-[#1a2738]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="rounded-xl border border-[#d9e1ec] bg-[#f8fafd] p-4 dark:border-[#1e2c3f] dark:bg-[#121c2a]">
            <div className="text-sm font-semibold text-[#0f1824] dark:text-[#f8fafc]">
              {chat.title}
            </div>
            <div className="mt-1 text-xs text-[#56677c] dark:text-[#8fa1b6] tabular-nums">
              {pluralizeMessages(chat.messages.length)} · Оформление: {theme === 'dark' ? 'Новогодняя ночь' : 'Зимний снег'}
            </div>
          </div>

          {!publishedUrl ? (
            <button
              type="button"
              onClick={handlePublishSnapshot}
              disabled={chat.messages.length === 0}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#185745] px-4 text-sm font-medium text-white transition-colors hover:bg-[#134738] disabled:opacity-50 dark:bg-[#d8ae5e] dark:text-[#090f17] dark:hover:bg-[#e3bc71]"
            >
              <Link2 className="h-4 w-4" aria-hidden="true" />
              <span>Создать ссылку на снимок</span>
            </button>
          ) : (
            <div className="space-y-2">
              <label
                htmlFor="published-url"
                className="block text-xs font-medium text-[#185745] dark:text-[#d8ae5e]"
              >
                Снимок готов — ссылка сохранена в этом браузере
              </label>
              <div className="flex gap-2">
                <input
                  id="published-url"
                  type="text"
                  readOnly
                  value={publishedUrl}
                  className="h-10 min-w-0 flex-1 rounded-xl border border-[#d9e1ec] bg-[#f8fafd] px-3 text-xs text-[#0f1824] font-mono dark:border-[#1e2c3f] dark:bg-[#0c131d] dark:text-[#e6edf5]"
                />
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#185745] px-3.5 text-xs font-medium text-white hover:bg-[#134738] dark:bg-[#d8ae5e] dark:text-[#090f17] dark:hover:bg-[#e3bc71] whitespace-nowrap shrink-0"
                >
                  {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedLink ? 'Скопировано' : 'Копировать'}</span>
                </button>
              </div>
            </div>
          )}

          <div className="border-t border-[#edf1f7] pt-4 dark:border-[#182436] space-y-3">
            <a
              href={telegramShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#d9e1ec] bg-[#f8fafd] px-3.5 text-xs font-medium text-[#0f1824] transition-colors hover:bg-[#eef2f8] dark:border-[#243449] dark:bg-[#141f2f] dark:text-[#f1f5f9] dark:hover:bg-[#1d2c40] whitespace-nowrap"
            >
              <Send className="h-3.5 w-3.5 text-[#185745] dark:text-[#d8ae5e]" aria-hidden="true" />
              <span>Поделиться в Telegram</span>
            </a>

            <div>
              <div className="mb-2.5 text-xs font-medium text-[#56677c] dark:text-[#8fa1b6]">
                Экспорт и копирование
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={handleCopyMarkdown}
                  className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#d9e1ec] bg-white px-3 text-xs font-medium text-[#0f1824] hover:bg-[#f5f7fb] dark:border-[#1e2c3f] dark:bg-[#121c2a] dark:text-[#f1f5f9] dark:hover:bg-[#182436] whitespace-nowrap"
                >
                  {copiedMd ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedMd ? 'Готово' : 'Текст MD'}</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    downloadFile(`${slug}.md`, formatChatAsMarkdown(chat), 'text/markdown;charset=utf-8')
                  }
                  className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#d9e1ec] bg-white px-3 text-xs font-medium text-[#0f1824] hover:bg-[#f5f7fb] dark:border-[#1e2c3f] dark:bg-[#121c2a] dark:text-[#f1f5f9] dark:hover:bg-[#182436] whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Скачать MD</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    downloadFile(`${slug}.html`, formatChatAsHtml(chat, theme), 'text/html;charset=utf-8')
                  }
                  className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#d9e1ec] bg-white px-3 text-xs font-medium text-[#0f1824] hover:bg-[#f5f7fb] dark:border-[#1e2c3f] dark:bg-[#121c2a] dark:text-[#f1f5f9] dark:hover:bg-[#182436] whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Скачать HTML</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
