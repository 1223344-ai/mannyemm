import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  FileSpreadsheet,
  FileText,
  Film,
  Mic,
  MicOff,
  Paperclip,
  SlidersHorizontal,
  Square,
  X,
} from 'lucide-react';
import type { AttachmentItem, BehaviorStyle, ChatMode } from '../types/chat';
import { BEHAVIOR_STYLE_META, CHAT_MODE_META } from '../types/chat';
import { formatFileSize } from '../utils/chatHelpers';

interface ComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  onStop: () => void;
  isGenerating: boolean;
  mode: ChatMode;
  onModeChange: (mode: ChatMode) => void;
  style: BehaviorStyle;
  memoryEnabled: boolean;
  memoryCount: number;
  onOpenStyleMemory: () => void;
  attachments: AttachmentItem[];
  onAddFiles: (files: FileList | File[]) => void;
  onRemoveAttachment: (id: string) => void;
  isRecording: boolean;
  isTranscribing: boolean;
  onToggleVoice: () => void;
  composerRef: React.RefObject<HTMLTextAreaElement | null>;
}

const MODES: ChatMode[] = ['fast', 'smart', 'deep'];

export function Composer({
  value,
  onChange,
  onSend,
  onStop,
  isGenerating,
  mode,
  onModeChange,
  style,
  memoryEnabled,
  memoryCount,
  onOpenStyleMemory,
  attachments,
  onAddFiles,
  onRemoveAttachment,
  isRecording,
  isTranscribing,
  onToggleVoice,
  composerRef,
}: ComposerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  // Auto-resize textarea up to comfortable height
  useEffect(() => {
    const el = composerRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [value, composerRef]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (!isGenerating && (value.trim() || attachments.length > 0)) {
        onSend();
      }
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.files;
    if (items && items.length > 0) {
      onAddFiles(items);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer?.files?.length) {
      onAddFiles(e.dataTransfer.files);
    }
  };

  const canSend = !isGenerating && (value.trim().length > 0 || attachments.length > 0);

  return (
    <div className="mx-auto w-full max-w-[780px] px-3 pt-1.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-5">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`relative rounded-2xl border bg-white transition-colors dark:bg-[#0f1723] ${
          dragging
            ? 'border-[#185745] ring-2 ring-[#185745]/20 dark:border-[#d8ae5e] dark:ring-[#d8ae5e]/20'
            : 'border-[#d9e1ec] dark:border-[#1e2c3f]'
        }`}
      >
        {dragging && (
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-2xl bg-white/90 text-sm font-medium text-[#185745] dark:bg-[#0f1723]/92 dark:text-[#d8ae5e]">
            Отпустите файл, чтобы прикрепить его к сообщению
          </div>
        )}

        {/* Top control strip: mode selector + style & memory button */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#edf1f7] px-3 py-2 dark:border-[#182436]">
          <div
            role="radiogroup"
            aria-label="Режим работы"
            className="flex items-center gap-0.5 rounded-lg bg-[#f0f3f8] p-0.5 dark:bg-[#141f2f]"
          >
            {MODES.map((m) => {
              const active = mode === m;
              return (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onModeChange(m)}
                  title={CHAT_MODE_META[m].shortDesc}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white text-[#0f1824] shadow-xs dark:bg-[#223248] dark:text-[#f8fafc]'
                      : 'text-[#56677c] hover:text-[#0f1824] dark:text-[#8fa1b6] dark:hover:text-[#e6edf5]'
                  }`}
                >
                  {CHAT_MODE_META[m].label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onOpenStyleMemory}
            aria-label="Настроить стиль поведения и память о мышлении"
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-[#56677c] transition-colors hover:bg-[#f0f3f8] hover:text-[#0f1824] dark:text-[#8fa1b6] dark:hover:bg-[#182436] dark:hover:text-[#f1f5f9] whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{BEHAVIOR_STYLE_META[style].label}</span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span className="hidden sm:inline">
              {memoryEnabled ? `Память: ${memoryCount}` : 'Память выкл.'}
            </span>
          </button>
        </div>

        {/* Attachment previews */}
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-2 px-3 pt-2.5">
            {attachments.map((att) => {
              const Icon =
                att.category === 'video'
                  ? Film
                  : att.name.match(/\.(xlsx?|csv)$/i)
                    ? FileSpreadsheet
                    : FileText;
              return (
                <div
                  key={att.id}
                  className="group relative flex items-center gap-2 rounded-xl border border-[#d9e1ec] bg-[#f5f7fb] p-1.5 pr-7 text-xs dark:border-[#243449] dark:bg-[#141f2f]"
                >
                  {att.category === 'image' && att.previewUrl ? (
                    <img
                      src={att.previewUrl}
                      alt={att.name}
                      className="h-9 w-9 rounded-lg object-cover"
                    />
                  ) : (
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-[#185745] dark:bg-[#0f1723] dark:text-[#d8ae5e]">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="max-w-[130px] truncate font-medium text-[#0f1824] dark:text-[#f1f5f9]">
                      {att.name}
                    </div>
                    <div className="text-[11px] text-[#6f8094] dark:text-[#7f92a8] tabular-nums">
                      {formatFileSize(att.size)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveAttachment(att.id)}
                    aria-label={`Удалить файл ${att.name}`}
                    className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full text-[#56677c] transition-colors hover:bg-[#dce3ec] hover:text-[#0f1824] dark:text-[#8fa1b6] dark:hover:bg-[#243449] dark:hover:text-[#f1f5f9]"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Textarea */}
        <div className="px-3.5 pt-2.5 pb-1.5">
          <textarea
            ref={composerRef}
            rows={1}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            placeholder={
              isRecording
                ? 'Слушаю вас… нажмите микрофон, чтобы остановить'
                : isTranscribing
                  ? 'Превращаю голос в текст…'
                  : 'Напишите сообщение MannyGPT…'
            }
            aria-label="Поле ввода сообщения"
            className="max-h-[180px] min-h-[44px] w-full resize-none bg-transparent py-1 text-[15px] leading-relaxed text-[#0f1824] placeholder:text-[#7d8fa4] focus:outline-none dark:text-[#f1f5f9] dark:placeholder:text-[#667990]"
          />
        </div>

        {/* Bottom actions bar */}
        <div className="flex items-center justify-between gap-2 px-2.5 pb-2.5">
          <div className="flex items-center gap-1">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.csv,.ppt,.pptx,.txt,.md,.json"
              onChange={(e) => {
                if (e.target.files?.length) {
                  onAddFiles(e.target.files);
                }
                e.target.value = '';
              }}
              className="hidden"
              aria-hidden="true"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Прикрепить фото, видео или документ"
              title="Фото, видео, PDF, Word, Excel, PowerPoint"
              className="inline-flex h-10 w-10 sm:h-9 sm:w-auto sm:px-2.5 items-center justify-center gap-1.5 rounded-xl text-xs font-medium text-[#56677c] transition-colors hover:bg-[#f0f3f8] hover:text-[#0f1824] dark:text-[#8fa1b6] dark:hover:bg-[#182436] dark:hover:text-[#f1f5f9]"
            >
              <Paperclip className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Файл</span>
            </button>

            <button
              type="button"
              onClick={onToggleVoice}
              disabled={isTranscribing}
              aria-label={isRecording ? 'Остановить запись голоса' : 'Голосовой ввод'}
              title={isRecording ? 'Остановить запись (Esc)' : 'Голосовой ввод'}
              className={`inline-flex h-10 w-10 sm:h-9 sm:w-auto sm:px-2.5 items-center justify-center gap-1.5 rounded-xl text-xs font-medium transition-colors disabled:opacity-60 ${
                isRecording
                  ? 'bg-[#a6323b]/15 text-[#9c2a33] dark:bg-[#e56b73]/18 dark:text-[#f39ea4]'
                  : 'text-[#56677c] hover:bg-[#f0f3f8] hover:text-[#0f1824] dark:text-[#8fa1b6] dark:hover:bg-[#182436] dark:hover:text-[#f1f5f9]'
              }`}
            >
              {isRecording ? (
                <MicOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Mic className="h-4 w-4" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">
                {isTranscribing ? 'Распознаю…' : isRecording ? 'Стоп' : 'Голос'}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden text-[11px] text-[#7d8fa4] dark:text-[#667990] md:inline">
              Enter — отправить · Shift+Enter — перенос
            </span>

            {isGenerating ? (
              <button
                type="button"
                onClick={onStop}
                aria-label="Остановить генерацию"
                className="inline-flex h-10 min-w-[44px] sm:h-9 items-center justify-center gap-1.5 rounded-xl bg-[#0f1824] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#233246] dark:bg-[#e6edf5] dark:text-[#090f17] dark:hover:bg-white whitespace-nowrap shrink-0"
              >
                <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                <span>Стоп</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onSend}
                disabled={!canSend}
                aria-label="Отправить сообщение"
                className="inline-flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-xl bg-[#185745] text-white transition-colors hover:bg-[#134738] disabled:bg-[#dce3ec] disabled:text-[#8697ab] dark:bg-[#d8ae5e] dark:text-[#090f17] dark:hover:bg-[#e3bc71] dark:disabled:bg-[#1b2738] dark:disabled:text-[#55677c]"
              >
                <ArrowUp className="h-4 w-4 stroke-[2.25]" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
