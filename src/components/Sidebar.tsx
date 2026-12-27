import { useState } from 'react';
import {
  Bookmark,
  Check,
  Copy,
  Keyboard,
  Moon,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Search,
  SlidersHorizontal,
  Snowflake,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import type { ChatSession, SavedAnswer, ThemeMode } from '../types/chat';
import { filterAndSortChats, formatRelativeDay, pluralizeMessages } from '../utils/chatHelpers';

interface SidebarProps {
  chats: ChatSession[];
  activeChatId: string | null;
  savedAnswers: SavedAnswer[];
  theme: ThemeMode;
  snowEnabled: boolean;
  mobileOpen: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onCloseMobile: () => void;
  onSelectChat: (id: string) => void;
  onNewChat: () => void;
  onTogglePin: (id: string) => void;
  onRenameChat: (id: string, title: string) => void;
  onRequestDeleteChat: (id: string) => void;
  onToggleTheme: () => void;
  onToggleSnow: () => void;
  onOpenStyleMemory: () => void;
  onOpenShortcuts: () => void;
  onDeleteSaved: (id: string) => void;
  onCopyText: (text: string) => void;
}

export function Sidebar({
  chats,
  activeChatId,
  savedAnswers,
  theme,
  snowEnabled,
  mobileOpen,
  searchQuery,
  onSearchChange,
  onCloseMobile,
  onSelectChat,
  onNewChat,
  onTogglePin,
  onRenameChat,
  onRequestDeleteChat,
  onToggleTheme,
  onToggleSnow,
  onOpenStyleMemory,
  onOpenShortcuts,
  onDeleteSaved,
  onCopyText,
}: SidebarProps) {
  const [tab, setTab] = useState<'chats' | 'saved'>('chats');
  const [copiedSavedId, setCopiedSavedId] = useState<string | null>(null);
  const [editingChatId, setEditingChatId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  const commitRename = () => {
    if (editingChatId && editingTitle.trim()) {
      onRenameChat(editingChatId, editingTitle.trim());
    }
    setEditingChatId(null);
    setEditingTitle('');
  };

  const visibleChats = filterAndSortChats(chats, searchQuery);
  const pinnedChats = visibleChats.filter((c) => c.pinned);
  const regularChats = visibleChats.filter((c) => !c.pinned);

  const visibleSaved = searchQuery.trim()
    ? savedAnswers.filter(
        (s) =>
          s.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
          s.chatTitle.toLowerCase().includes(searchQuery.toLowerCase()),
      )
    : savedAnswers;

  const handleCopySaved = (item: SavedAnswer) => {
    onCopyText(item.content);
    setCopiedSavedId(item.id);
    setTimeout(() => setCopiedSavedId(null), 1600);
  };

  const renderChatRow = (chat: ChatSession) => {
    const active = chat.id === activeChatId;
    const isEditing = editingChatId === chat.id;

    if (isEditing) {
      return (
        <div
          key={chat.id}
          className="flex items-center gap-1.5 rounded-xl bg-[#e8edf5] px-2 py-2 dark:bg-[#192638]"
        >
          <input
            type="text"
            autoFocus
            value={editingTitle}
            onChange={(e) => setEditingTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commitRename();
              } else if (e.key === 'Escape') {
                e.stopPropagation();
                setEditingChatId(null);
                setEditingTitle('');
              }
            }}
            onBlur={commitRename}
            aria-label="Новое название чата"
            className="h-7 min-w-0 flex-1 rounded-lg border border-[#185745] bg-white px-2 text-[13px] text-[#0f1824] focus:outline-none dark:border-[#d8ae5e] dark:bg-[#0f1723] dark:text-[#f8fafc]"
          />
        </div>
      );
    }

    return (
      <div
        key={chat.id}
        className={`group flex items-center gap-1 rounded-xl px-2 py-2 transition-colors ${
          active
            ? 'bg-[#e8edf5] text-[#0f1824] dark:bg-[#192638] dark:text-[#f8fafc]'
            : 'text-[#3a4b5f] hover:bg-[#eef2f8] dark:text-[#aebdcf] dark:hover:bg-[#131e2d]'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            onSelectChat(chat.id);
            onCloseMobile();
          }}
          className="min-w-0 flex-1 text-left"
        >
          <div className="truncate text-[13.5px] font-medium leading-snug">{chat.title}</div>
          <div className="mt-0.5 text-[11px] text-[#6f8094] dark:text-[#788b9f] tabular-nums">
            {formatRelativeDay(chat.updatedAt)} · {pluralizeMessages(chat.messages.length)}
          </div>
        </button>

        <div className="flex shrink-0 items-center gap-0.5 sm:hidden sm:group-hover:flex sm:group-focus-within:flex">
          <button
            type="button"
            onClick={() => onTogglePin(chat.id)}
            aria-label={chat.pinned ? `Открепить чат «${chat.title}»` : `Закрепить чат «${chat.title}»`}
            title={chat.pinned ? 'Открепить' : 'Закрепить в ключевых'}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[#56677c] transition-colors hover:bg-white hover:text-[#185745] dark:text-[#8fa1b6] dark:hover:bg-[#223248] dark:hover:text-[#d8ae5e]"
          >
            {chat.pinned ? <PinOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Pin className="h-3.5 w-3.5" aria-hidden="true" />}
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingChatId(chat.id);
              setEditingTitle(chat.title);
            }}
            aria-label={`Переименовать чат «${chat.title}»`}
            title="Переименовать"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[#56677c] transition-colors hover:bg-white hover:text-[#0f1824] dark:text-[#8fa1b6] dark:hover:bg-[#223248] dark:hover:text-[#f8fafc]"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onRequestDeleteChat(chat.id)}
            aria-label={`Удалить чат «${chat.title}»`}
            title="Удалить (Ctrl+D)"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[#56677c] transition-colors hover:bg-white hover:text-[#a6323b] dark:text-[#8fa1b6] dark:hover:bg-[#223248] dark:hover:text-[#f09ca2]"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#f8fafd] border-r border-[#d9e1ec] dark:bg-[#0c131d] dark:border-[#1a2636]">
      {/* Brand row */}
      <div className="flex items-center justify-between px-4 pt-4 pb-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#185745] text-white dark:bg-[#d8ae5e] dark:text-[#090f17]">
            <Snowflake className="h-4 w-4" aria-hidden="true" />
          </div>
          <span className="truncate text-[16px] font-semibold tracking-tight text-[#0f1824] dark:text-[#f8fafc] whitespace-nowrap">
            MannyGPT
          </span>
        </div>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Закрыть меню"
          className="flex h-9 w-9 items-center justify-center rounded-lg text-[#56677c] hover:bg-[#e8edf5] lg:hidden dark:text-[#8fa1b6] dark:hover:bg-[#182436]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* New Chat Button */}
      <div className="px-3 pb-2.5">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="flex h-10 w-full items-center justify-between rounded-xl bg-[#185745] px-3.5 text-sm font-medium text-white transition-colors hover:bg-[#134738] dark:bg-[#d8ae5e] dark:text-[#090f17] dark:hover:bg-[#e3bc71]"
        >
          <span className="inline-flex items-center gap-2 whitespace-nowrap">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Новый чат
          </span>
          <span className="hidden text-[11px] opacity-80 sm:inline font-mono">Ctrl+N</span>
        </button>
      </div>

      {/* Search */}
      <div className="px-3 pb-2.5">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#738498] dark:text-[#708297]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Поиск по чатам и ответам…"
            aria-label="Поиск по чатам и сохранённым ответам"
            className="h-9 w-full rounded-xl border border-[#d9e1ec] bg-white pl-9 pr-3 text-[13px] text-[#0f1824] placeholder:text-[#7d8fa4] focus:border-[#185745] focus:outline-none dark:border-[#1e2c3f] dark:bg-[#0f1723] dark:text-[#f1f5f9] dark:placeholder:text-[#667990] dark:focus:border-[#d8ae5e]"
          />
        </div>
      </div>

      {/* Segmented Tabs */}
      <div className="px-3 pb-2">
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#eef2f8] p-1 dark:bg-[#121c2a]">
          <button
            type="button"
            onClick={() => setTab('chats')}
            className={`rounded-lg py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === 'chats'
                ? 'bg-white text-[#0f1824] shadow-xs dark:bg-[#1f2e42] dark:text-[#f8fafc]'
                : 'text-[#56677c] hover:text-[#0f1824] dark:text-[#8fa1b6] dark:hover:text-[#e6edf5]'
            }`}
          >
            Чаты ({chats.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('saved')}
            className={`rounded-lg py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === 'saved'
                ? 'bg-white text-[#0f1824] shadow-xs dark:bg-[#1f2e42] dark:text-[#f8fafc]'
                : 'text-[#56677c] hover:text-[#0f1824] dark:text-[#8fa1b6] dark:hover:text-[#e6edf5]'
            }`}
          >
            Сохранённые ({savedAnswers.length})
          </button>
        </div>
      </div>

      {/* Scrollable list */}
      <nav aria-label="История чатов" className="flex-1 overflow-y-auto px-2.5 py-2 space-y-4">
        {tab === 'chats' ? (
          <>
            {pinnedChats.length > 0 && (
              <div>
                <div className="px-2 pb-1.5 text-[11px] font-medium text-[#6f8094] dark:text-[#788b9f]">
                  Ключевые чаты
                </div>
                <div className="space-y-0.5">{pinnedChats.map(renderChatRow)}</div>
              </div>
            )}

            {regularChats.length > 0 && (
              <div>
                <div className="px-2 pb-1.5 text-[11px] font-medium text-[#6f8094] dark:text-[#788b9f]">
                  Недавние
                </div>
                <div className="space-y-0.5">{regularChats.map(renderChatRow)}</div>
              </div>
            )}

            {visibleChats.length === 0 && (
              <div className="px-3 py-8 text-center text-xs leading-relaxed text-[#6f8094] dark:text-[#788b9f]">
                {searchQuery.trim()
                  ? 'По вашему запросу ничего не нашлось.'
                  : 'Пока нет диалогов. Нажмите «Новый чат», чтобы начать.'}
              </div>
            )}
          </>
        ) : (
          <div className="space-y-2">
            {visibleSaved.length === 0 ? (
              <div className="px-3 py-8 text-center text-xs leading-relaxed text-[#6f8094] dark:text-[#788b9f]">
                {searchQuery.trim()
                  ? 'Среди сохранённых ответов совпадений нет.'
                  : 'Нажмите «Сохранить» под любым ответом, чтобы вернуть его сюда.'}
              </div>
            ) : (
              visibleSaved.map((item) => (
                <article
                  key={item.id}
                  className="rounded-xl border border-[#d9e1ec] bg-white p-3 dark:border-[#1e2c3f] dark:bg-[#0f1723]"
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#185745] dark:text-[#d8ae5e] truncate">
                      <Bookmark className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.chatTitle}</span>
                    </span>
                    <span className="shrink-0 text-[10px] text-[#6f8094] dark:text-[#788b9f] tabular-nums">
                      {formatRelativeDay(item.savedAt)}
                    </span>
                  </div>
                  <p className="line-clamp-4 text-[12.5px] leading-relaxed text-[#29384a] dark:text-[#c7d2df]">
                    {item.content}
                  </p>
                  <div className="mt-2.5 flex items-center justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => handleCopySaved(item)}
                      aria-label="Копировать сохранённый ответ"
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-[#56677c] hover:bg-[#eef2f8] hover:text-[#0f1824] dark:text-[#8fa1b6] dark:hover:bg-[#1a2738] dark:hover:text-[#f1f5f9]"
                    >
                      {copiedSavedId === item.id ? (
                        <Check className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3 w-3" aria-hidden="true" />
                      )}
                      <span>{copiedSavedId === item.id ? 'Скопировано' : 'Копия'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSaved(item.id)}
                      aria-label="Удалить сохранённый ответ"
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-[#56677c] hover:bg-[#fdf2f2] hover:text-[#a6323b] dark:text-[#8fa1b6] dark:hover:bg-[#2a191b] dark:hover:text-[#f09ca2]"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      <span>Убрать</span>
                    </button>
                  </div>
                </article>
              ))
            )}
          </div>
        )}
      </nav>

      {/* Footer preferences */}
      <div className="border-t border-[#d9e1ec] p-2.5 space-y-1 dark:border-[#1a2636]">
        <button
          type="button"
          onClick={onOpenStyleMemory}
          className="flex h-9 w-full items-center gap-2.5 rounded-xl px-2.5 text-[13px] text-[#3a4b5f] transition-colors hover:bg-[#e8edf5] hover:text-[#0f1824] dark:text-[#aebdcf] dark:hover:bg-[#162233] dark:hover:text-[#f8fafc]"
        >
          <SlidersHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">Стиль и память</span>
        </button>

        <div className="grid grid-cols-3 gap-1 pt-0.5">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={
              theme === 'dark'
                ? 'Включить светлую тему Зимний снег'
                : 'Включить тёмную тему Новогодняя ночь'
            }
            title={theme === 'dark' ? 'Тема: Новогодняя ночь' : 'Тема: Зимний снег'}
            className="flex h-9 items-center justify-center gap-1.5 rounded-xl text-xs font-medium text-[#3a4b5f] transition-colors hover:bg-[#e8edf5] hover:text-[#0f1824] dark:text-[#aebdcf] dark:hover:bg-[#162233] dark:hover:text-[#f8fafc]"
          >
            {theme === 'dark' ? (
              <Moon className="h-3.5 w-3.5 text-[#d8ae5e]" aria-hidden="true" />
            ) : (
              <Sun className="h-3.5 w-3.5 text-[#185745]" aria-hidden="true" />
            )}
            <span>Тема</span>
          </button>

          <button
            type="button"
            onClick={onToggleSnow}
            aria-label={snowEnabled ? 'Выключить снег' : 'Включить снег'}
            title={snowEnabled ? 'Снег включён' : 'Снег выключен'}
            className={`flex h-9 items-center justify-center gap-1.5 rounded-xl text-xs font-medium transition-colors ${
              snowEnabled
                ? 'bg-[#e8edf5]/80 text-[#185745] dark:bg-[#162233] dark:text-[#d8ae5e]'
                : 'text-[#56677c] hover:bg-[#e8edf5] dark:text-[#8fa1b6] dark:hover:bg-[#162233]'
            }`}
          >
            <Snowflake className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Снег</span>
          </button>

          <button
            type="button"
            onClick={onOpenShortcuts}
            aria-label="Горячие клавиши"
            title="Горячие клавиши"
            className="flex h-9 items-center justify-center gap-1.5 rounded-xl text-xs font-medium text-[#3a4b5f] transition-colors hover:bg-[#e8edf5] hover:text-[#0f1824] dark:text-[#aebdcf] dark:hover:bg-[#162233] dark:hover:text-[#f8fafc]"
          >
            <Keyboard className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Клавиши</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden h-full w-[276px] shrink-0 lg:block z-10">{sidebarContent}</aside>

      {/* Mobile slide-out drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            aria-hidden="true"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-[#090f17]/55 backdrop-blur-[2px]"
          />
          <aside className="relative z-10 h-full w-[290px] max-w-[85vw]">{sidebarContent}</aside>
        </div>
      )}
    </>
  );
}
