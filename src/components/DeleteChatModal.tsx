import { X } from 'lucide-react';

interface DeleteChatModalProps {
  open: boolean;
  chatTitle: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export function DeleteChatModal({
  open,
  chatTitle,
  onCancel,
  onConfirm,
}: DeleteChatModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-chat-title"
    >
      <div
        aria-hidden="true"
        onClick={onCancel}
        className="fixed inset-0 bg-[#090f17]/60 backdrop-blur-[2px]"
      />
      <div className="relative z-10 w-full max-w-[400px] overflow-hidden rounded-2xl border border-[#d9e1ec] bg-white shadow-xl dark:border-[#1e2c3f] dark:bg-[#0f1723]">
        <div className="flex items-center justify-between border-b border-[#edf1f7] px-5 py-4 dark:border-[#182436]">
          <h2 id="delete-chat-title" className="text-base font-semibold text-[#0f1824] dark:text-[#f8fafc]">
            Удалить чат?
          </h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Отменить удаление"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#56677c] hover:bg-[#eef2f8] dark:text-[#8fa1b6] dark:hover:bg-[#1a2738]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5">
          <p className="text-sm leading-relaxed text-[#435469] dark:text-[#a8b8cb]">
            Диалог «<span className="font-medium text-[#0f1824] dark:text-[#f1f5f9]">{chatTitle}</span>» будет удалён из истории без возможности восстановления.
          </p>

          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="h-9 rounded-xl border border-[#d9e1ec] bg-white px-4 text-xs font-medium text-[#0f1824] hover:bg-[#f5f7fb] dark:border-[#243449] dark:bg-[#141f2f] dark:text-[#f1f5f9] dark:hover:bg-[#1d2c40]"
            >
              Отмена
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className="h-9 rounded-xl bg-[#a6323b] px-4 text-xs font-medium text-white hover:bg-[#8d2830]"
            >
              Удалить
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
