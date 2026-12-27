import { X } from 'lucide-react';

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  { keys: 'Enter', desc: 'Отправить сообщение' },
  { keys: 'Shift + Enter', desc: 'Перенос строки в поле ввода' },
  { keys: 'Ctrl + N', desc: 'Создать новый чат (также Alt + N)' },
  { keys: 'Ctrl + D', desc: 'Удалить текущий чат' },
  { keys: 'Esc', desc: 'Закрыть окно, меню или остановить запись / ответ' },
];

export function ShortcutsModal({ open, onClose }: ShortcutsModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-title"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-[#090f17]/60 backdrop-blur-[2px]"
      />
      <div className="relative z-10 w-full max-w-[440px] overflow-hidden rounded-2xl border border-[#d9e1ec] bg-white shadow-xl dark:border-[#1e2c3f] dark:bg-[#0f1723]">
        <div className="flex items-center justify-between border-b border-[#edf1f7] px-5 py-4 dark:border-[#182436]">
          <h2 id="shortcuts-title" className="text-base font-semibold text-[#0f1824] dark:text-[#f8fafc]">
            Клавиши и управление
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть подсказки по клавишам"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#56677c] hover:bg-[#eef2f8] dark:text-[#8fa1b6] dark:hover:bg-[#1a2738]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-2.5">
          {SHORTCUTS.map((item) => (
            <div
              key={item.keys}
              className="flex items-center justify-between gap-4 border-b border-[#edf1f7] pb-2.5 last:border-0 last:pb-0 dark:border-[#182436]"
            >
              <span className="text-sm text-[#3a4b5f] dark:text-[#c7d2df]">{item.desc}</span>
              <kbd className="shrink-0 rounded-lg border border-[#d9e1ec] bg-[#f5f7fb] px-2 py-1 font-mono text-[11px] font-medium text-[#0f1824] dark:border-[#243449] dark:bg-[#141f2f] dark:text-[#f1f5f9] whitespace-nowrap">
                {item.keys}
              </kbd>
            </div>
          ))}

          <p className="pt-2 text-xs leading-relaxed text-[#6f8094] dark:text-[#788b9f]">
            На телефонах боковая панель открывается кнопкой меню сверху, а все кнопки отправки, файлов и микрофона адаптированы под нажатие пальцем.
          </p>
        </div>
      </div>
    </div>
  );
}
