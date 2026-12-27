import { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import type { BehaviorStyle, MemoryNote } from '../types/chat';
import { BEHAVIOR_STYLE_META } from '../types/chat';

interface StyleMemoryModalProps {
  open: boolean;
  style: BehaviorStyle;
  customInstruction: string;
  memoryEnabled: boolean;
  memoryNotes: MemoryNote[];
  onClose: () => void;
  onStyleChange: (style: BehaviorStyle) => void;
  onCustomInstructionChange: (text: string) => void;
  onMemoryEnabledChange: (enabled: boolean) => void;
  onAddMemoryNote: (text: string) => void;
  onDeleteMemoryNote: (id: string) => void;
  onClearMemory: () => void;
}

const STYLES: BehaviorStyle[] = ['balanced', 'concise', 'friendly', 'expert', 'creative'];

export function StyleMemoryModal({
  open,
  style,
  customInstruction,
  memoryEnabled,
  memoryNotes,
  onClose,
  onStyleChange,
  onCustomInstructionChange,
  onMemoryEnabledChange,
  onAddMemoryNote,
  onDeleteMemoryNote,
  onClearMemory,
}: StyleMemoryModalProps) {
  const [newNote, setNewNote] = useState('');

  if (!open) return null;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newNote.trim();
    if (!cleaned) return;
    onAddMemoryNote(cleaned);
    setNewNote('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="style-memory-title"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-[#090f17]/60 backdrop-blur-[2px]"
      />
      <div className="relative z-10 flex max-h-[88vh] w-full max-w-[580px] flex-col overflow-hidden rounded-2xl border border-[#d9e1ec] bg-white shadow-xl dark:border-[#1e2c3f] dark:bg-[#0f1723]">
        <div className="flex items-center justify-between border-b border-[#edf1f7] px-5 py-4 dark:border-[#182436]">
          <h2
            id="style-memory-title"
            className="text-base font-semibold text-[#0f1824] dark:text-[#f8fafc]"
          >
            Стиль поведения и память о мышлении
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно настроек"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#56677c] hover:bg-[#eef2f8] dark:text-[#8fa1b6] dark:hover:bg-[#1a2738]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
          {/* Style selection */}
          <section>
            <h3 className="text-xs font-semibold text-[#56677c] dark:text-[#8fa1b6] mb-2.5">
              Стиль ответов
            </h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {STYLES.map((key) => {
                const active = style === key;
                const meta = BEHAVIOR_STYLE_META[key];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onStyleChange(key)}
                    className={`rounded-xl border p-3 text-left transition-colors ${
                      active
                        ? 'border-[#185745] bg-[#185745]/6 dark:border-[#d8ae5e] dark:bg-[#d8ae5e]/10'
                        : 'border-[#d9e1ec] bg-white hover:bg-[#f5f7fb] dark:border-[#1e2c3f] dark:bg-[#121c2a] dark:hover:bg-[#172436]'
                    }`}
                  >
                    <div className="text-sm font-medium text-[#0f1824] dark:text-[#f8fafc]">
                      {meta.label}
                    </div>
                    <div className="mt-0.5 text-xs leading-relaxed text-[#56677c] dark:text-[#8fa1b6]">
                      {meta.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Custom instruction */}
          <section>
            <label
              htmlFor="custom-instruction"
              className="block text-xs font-semibold text-[#56677c] dark:text-[#8fa1b6] mb-2"
            >
              Своё пожелание к стилю (необязательно)
            </label>
            <textarea
              id="custom-instruction"
              rows={2}
              value={customInstruction}
              onChange={(e) => onCustomInstructionChange(e.target.value)}
              placeholder="Например: добавляй короткий вывод в конце и избегай сложных терминов."
              className="w-full rounded-xl border border-[#d9e1ec] bg-[#f8fafd] px-3.5 py-2.5 text-sm text-[#0f1824] placeholder:text-[#7d8fa4] focus:border-[#185745] focus:outline-none dark:border-[#1e2c3f] dark:bg-[#0c131d] dark:text-[#f1f5f9] dark:placeholder:text-[#667990] dark:focus:border-[#d8ae5e]"
            />
          </section>

          {/* Thinking memory */}
          <section className="space-y-3 border-t border-[#edf1f7] pt-5 dark:border-[#182436]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-sm font-semibold text-[#0f1824] dark:text-[#f8fafc]">
                  Память о мышлении
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-[#56677c] dark:text-[#8fa1b6]">
                  MannyGPT учитывает эти заметки во всех диалогах, чтобы подстраиваться под ваш ход мыслей.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={memoryEnabled}
                aria-label="Включить или выключить память о мышлении"
                onClick={() => onMemoryEnabledChange(!memoryEnabled)}
                className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                  memoryEnabled
                    ? 'bg-[#185745] dark:bg-[#d8ae5e]'
                    : 'bg-[#cbd5e1] dark:bg-[#2a394c]'
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition-transform ${
                    memoryEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <form onSubmit={handleAdd} className="flex gap-2">
              <input
                type="text"
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                placeholder="Добавить заметку о предпочтениях…"
                aria-label="Новая заметка памяти"
                className="h-10 min-w-0 flex-1 rounded-xl border border-[#d9e1ec] bg-[#f8fafd] px-3.5 text-sm text-[#0f1824] placeholder:text-[#7d8fa4] focus:border-[#185745] focus:outline-none dark:border-[#1e2c3f] dark:bg-[#0c131d] dark:text-[#f1f5f9] dark:placeholder:text-[#667990] dark:focus:border-[#d8ae5e]"
              />
              <button
                type="submit"
                disabled={!newNote.trim()}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#185745] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#134738] disabled:opacity-50 dark:bg-[#d8ae5e] dark:text-[#090f17] dark:hover:bg-[#e3bc71] whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Добавить
              </button>
            </form>

            {memoryNotes.length > 0 ? (
              <div className="space-y-2">
                {memoryNotes.map((note) => (
                  <div
                    key={note.id}
                    className="flex items-start justify-between gap-2 rounded-xl border border-[#d9e1ec] bg-[#f8fafd] px-3.5 py-2.5 text-sm text-[#29384a] dark:border-[#1e2c3f] dark:bg-[#121c2a] dark:text-[#d5e0ec]"
                  >
                    <span className="leading-snug">{note.text}</span>
                    <button
                      type="button"
                      onClick={() => onDeleteMemoryNote(note.id)}
                      aria-label={`Удалить заметку «${note.text}»`}
                      className="shrink-0 rounded-lg p-1 text-[#6f8094] hover:bg-[#fdf2f2] hover:text-[#a6323b] dark:hover:bg-[#2a191b] dark:hover:text-[#f09ca2]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={onClearMemory}
                  className="text-xs font-medium text-[#7c2929] hover:underline dark:text-[#e99ea3]"
                >
                  Очистить всю память
                </button>
              </div>
            ) : (
              <p className="text-xs text-[#6f8094] dark:text-[#788b9f]">
                Память пока пуста. Добавьте короткую подсказку о том, как вам удобнее думать и получать ответы.
              </p>
            )}
          </section>
        </div>

        <div className="flex justify-end border-t border-[#edf1f7] px-5 py-3.5 dark:border-[#182436]">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-xl bg-[#0f1824] px-4 text-xs font-medium text-white hover:bg-[#213144] dark:bg-[#e6edf5] dark:text-[#090f17] dark:hover:bg-white"
          >
            Готово
          </button>
        </div>
      </div>
    </div>
  );
}
