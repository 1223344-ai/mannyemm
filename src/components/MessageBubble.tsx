import { useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  FileSpreadsheet,
  FileText,
  Film,
  Image as ImageIcon,
  RefreshCw,
  Square,
  Volume2,
  Snowflake,
  AlertCircle,
} from 'lucide-react';
import type { AttachmentItem, ChatMessage } from '../types/chat';
import { CHAT_MODE_META } from '../types/chat';
import { formatFileSize, formatShortTime } from '../utils/chatHelpers';
import { MarkdownRenderer } from './MarkdownRenderer';

interface MessageBubbleProps {
  message: ChatMessage;
  isSaved: boolean;
  isSpeaking: boolean;
  isTtsLoading: boolean;
  isBusy: boolean;
  onCopy: (text: string) => void;
  onToggleSave: (message: ChatMessage) => void;
  onToggleSpeak: (message: ChatMessage) => void;
  onRegenerate: (message: ChatMessage) => void;
}

function AttachmentBadge({ att }: { att: AttachmentItem }) {
  if (att.category === 'image' && att.previewUrl) {
    return (
      <div className="overflow-hidden rounded-xl border border-[#d9e1ec] bg-[#eef2f8] dark:border-[#1e2c3f] dark:bg-[#141f2f]">
        <img
          src={att.previewUrl}
          alt={att.name}
          className="max-h-48 max-w-[260px] object-cover"
        />
      </div>
    );
  }

  const Icon =
    att.category === 'video'
      ? Film
      : att.category === 'image'
        ? ImageIcon
        : att.name.match(/\.(xlsx?|csv)$/i)
          ? FileSpreadsheet
          : FileText;

  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-[#d9e1ec] bg-white px-3 py-2 text-xs text-[#29384a] dark:border-[#1e2c3f] dark:bg-[#131e2d] dark:text-[#d5e0ec]">
      <Icon className="h-4 w-4 shrink-0 text-[#185745] dark:text-[#d8ae5e]" aria-hidden="true" />
      <span className="max-w-[180px] truncate font-medium">{att.name}</span>
      <span className="text-[#6f8094] dark:text-[#7f92a8] tabular-nums">{formatFileSize(att.size)}</span>
    </div>
  );
}

export function MessageBubble({
  message,
  isSaved,
  isSpeaking,
  isTtsLoading,
  isBusy,
  onCopy,
  onToggleSave,
  onToggleSpeak,
  onRegenerate,
}: MessageBubbleProps) {
  const [copied, setCopied] = useState(false);
  const [thoughtOpen, setThoughtOpen] = useState(false);

  const handleCopy = () => {
    onCopy(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  if (message.role === 'user') {
    return (
      <div className="animate-message-enter flex justify-end">
        <div className="flex max-w-[88%] flex-col items-end gap-2 sm:max-w-[78%]">
          {message.attachments && message.attachments.length > 0 && (
            <div className="flex flex-wrap justify-end gap-2">
              {message.attachments.map((att) => (
                <AttachmentBadge key={att.id} att={att} />
              ))}
            </div>
          )}
          <div className="rounded-2xl border border-[#d9e1ec] bg-white px-4 py-3 text-[15px] leading-[1.6] text-[#0f1824] dark:border-[#243449] dark:bg-[#141f2f] dark:text-[#f1f5f9] break-words whitespace-pre-wrap">
            {message.content}
          </div>
          <span className="px-1 text-[11px] text-[#6f8094] dark:text-[#7a8ca3] tabular-nums">
            Вы · {formatShortTime(message.createdAt)}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-message-enter flex items-start gap-3">
      <div
        aria-hidden="true"
        className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#d9e1ec] bg-white text-[#185745] dark:border-[#1e2c3f] dark:bg-[#0f1723] dark:text-[#d8ae5e]"
      >
        <Snowflake className="h-4 w-4" />
      </div>

      <div className="min-w-0 flex-1">
        <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#56677c] dark:text-[#8fa1b6]">
          <span className="font-semibold text-[#0f1824] dark:text-[#f1f5f9]">MannyGPT</span>
          {message.mode && (
            <>
              <span aria-hidden="true">·</span>
              <span>{CHAT_MODE_META[message.mode].label}</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{formatShortTime(message.createdAt)}</span>
        </div>

        {message.thought && (
          <div className="mb-2.5">
            <button
              type="button"
              onClick={() => setThoughtOpen((prev) => !prev)}
              aria-expanded={thoughtOpen}
              className="inline-flex items-center gap-1.5 rounded-lg py-1 text-xs font-medium text-[#56677c] transition-colors hover:text-[#0f1824] dark:text-[#8fa1b6] dark:hover:text-[#f1f5f9]"
            >
              {thoughtOpen ? (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Ход размышлений</span>
            </button>
            {thoughtOpen && (
              <div className="mt-1 rounded-xl border border-[#d9e1ec] bg-[#eef2f8]/70 px-3.5 py-2.5 text-[13px] leading-relaxed text-[#435469] dark:border-[#1e2c3f] dark:bg-[#0f1723] dark:text-[#98a9be] whitespace-pre-wrap">
                {message.thought}
              </div>
            )}
          </div>
        )}

        {message.isError ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-[#d9b4b4] bg-[#fdf5f5] px-4 py-3 text-sm leading-relaxed text-[#7c2929] dark:border-[#4b272a] dark:bg-[#231416] dark:text-[#f0c0c0]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{message.content}</span>
          </div>
        ) : (
          <div className="min-h-[24px]">
            {message.content ? (
              <MarkdownRenderer content={message.content} />
            ) : message.isStreaming ? (
              <p className="text-sm text-[#56677c] dark:text-[#8fa1b6]">Готовлю ответ…</p>
            ) : null}
          </div>
        )}

        {!message.isStreaming && message.content && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={handleCopy}
              aria-label="Копировать ответ"
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#56677c] transition-colors hover:bg-[#e8edf5] hover:text-[#0f1824] dark:text-[#8fa1b6] dark:hover:bg-[#162233] dark:hover:text-[#f1f5f9] whitespace-nowrap shrink-0"
            >
              {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
              <span>{copied ? 'Скопировано' : 'Копировать'}</span>
            </button>

            {!message.isError && (
              <>
                <button
                  type="button"
                  onClick={() => onToggleSave(message)}
                  aria-label={isSaved ? 'Убрать из сохранённых' : 'Сохранить ответ'}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isSaved
                      ? 'text-[#185745] bg-[#185745]/10 hover:bg-[#185745]/15 dark:text-[#d8ae5e] dark:bg-[#d8ae5e]/12 dark:hover:bg-[#d8ae5e]/18'
                      : 'text-[#56677c] hover:bg-[#e8edf5] hover:text-[#0f1824] dark:text-[#8fa1b6] dark:hover:bg-[#162233] dark:hover:text-[#f1f5f9]'
                  }`}
                >
                  {isSaved ? (
                    <BookmarkCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{isSaved ? 'Сохранено' : 'Сохранить'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleSpeak(message)}
                  disabled={isTtsLoading}
                  aria-label={isSpeaking ? 'Остановить озвучку' : 'Озвучить ответ'}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 ${
                    isSpeaking
                      ? 'text-[#185745] bg-[#185745]/10 dark:text-[#d8ae5e] dark:bg-[#d8ae5e]/12'
                      : 'text-[#56677c] hover:bg-[#e8edf5] hover:text-[#0f1824] dark:text-[#8fa1b6] dark:hover:bg-[#162233] dark:hover:text-[#f1f5f9]'
                  }`}
                >
                  {isSpeaking ? (
                    <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{isTtsLoading ? 'Загрузка…' : isSpeaking ? 'Стоп' : 'Озвучить'}</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => onRegenerate(message)}
              disabled={isBusy}
              aria-label="Перегенерировать ответ"
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#56677c] transition-colors hover:bg-[#e8edf5] hover:text-[#0f1824] disabled:opacity-50 dark:text-[#8fa1b6] dark:hover:bg-[#162233] dark:hover:text-[#f1f5f9] whitespace-nowrap shrink-0"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Ещё раз</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
