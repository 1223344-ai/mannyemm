import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Menu,
  Moon,
  Share2,
  Snowflake,
  Sun,
  X,
} from 'lucide-react';
import type {
  AttachmentItem,
  BehaviorStyle,
  ChatMessage,
  ChatMode,
  ChatSession,
  MemoryNote,
  PublishedSnapshot,
  SavedAnswer,
  ThemeMode,
} from './types/chat';
import { CHAT_MODE_META } from './types/chat';
import {
  buildSystemInstruction,
  createChatTitle,
  generateId,
  toFriendlyErrorMessage,
  validateAttachment,
} from './utils/chatHelpers';
import { copyTextSafely } from './utils/clipboard';
import { SEED_CHATS, SEED_MEMORY_NOTES, SEED_SAVED_ANSWERS } from './data/seedData';
import { SnowCanvas } from './components/SnowCanvas';
import { Sidebar } from './components/Sidebar';
import { WelcomeView } from './components/WelcomeView';
import { MessageBubble } from './components/MessageBubble';
import { Composer } from './components/Composer';
import { StyleMemoryModal } from './components/StyleMemoryModal';
import { PublishModal } from './components/PublishModal';
import { ShortcutsModal } from './components/ShortcutsModal';
import { DeleteChatModal } from './components/DeleteChatModal';
import { MarkdownRenderer } from './components/MarkdownRenderer';

const STORAGE_KEYS = {
  theme: 'mannygpt:theme',
  snow: 'mannygpt:snow',
  chats: 'mannygpt:chats',
  saved: 'mannygpt:saved',
  style: 'mannygpt:style',
  customInstruction: 'mannygpt:customInstruction',
  memoryEnabled: 'mannygpt:memoryEnabled',
  memoryNotes: 'mannygpt:memoryNotes',
  published: 'mannygpt:published',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      resolve(result);
    };
    reader.onerror = () => reject(new Error('Не удалось прочитать файл.'));
    reader.readAsDataURL(file);
  });
}

export default function App() {
  // Check if viewing a published snapshot (?share=<id>)
  const shareId = useMemo(() => {
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get('share');
  }, []);

  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.theme) === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  const [snowEnabled, setSnowEnabled] = useState<boolean>(() =>
    readStorage<boolean>(STORAGE_KEYS.snow, true),
  );
  const [chats, setChats] = useState<ChatSession[]>(() =>
    readStorage<ChatSession[]>(STORAGE_KEYS.chats, SEED_CHATS),
  );
  const [activeChatId, setActiveChatId] = useState<string | null>(() => {
    const stored = readStorage<ChatSession[]>(STORAGE_KEYS.chats, SEED_CHATS);
    return stored[0]?.id ?? null;
  });
  const [savedAnswers, setSavedAnswers] = useState<SavedAnswer[]>(() =>
    readStorage<SavedAnswer[]>(STORAGE_KEYS.saved, SEED_SAVED_ANSWERS),
  );
  const [mode, setMode] = useState<ChatMode>('smart');
  const [style, setStyle] = useState<BehaviorStyle>(() =>
    readStorage<BehaviorStyle>(STORAGE_KEYS.style, 'balanced'),
  );
  const [customInstruction, setCustomInstruction] = useState<string>(() =>
    readStorage<string>(STORAGE_KEYS.customInstruction, ''),
  );
  const [memoryEnabled, setMemoryEnabled] = useState<boolean>(() =>
    readStorage<boolean>(STORAGE_KEYS.memoryEnabled, true),
  );
  const [memoryNotes, setMemoryNotes] = useState<MemoryNote[]>(() =>
    readStorage<MemoryNote[]>(STORAGE_KEYS.memoryNotes, SEED_MEMORY_NOTES),
  );

  // Composer & UI state
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<AttachmentItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [styleMemoryOpen, setStyleMemoryOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [toast, setToast] = useState<{ type: 'error' | 'info'; text: string } | null>(null);

  // Voice input state
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const recognitionRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  // TTS playback state
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [ttsLoadingId, setTtsLoadingId] = useState<string | null>(null);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const mainScrollRef = useRef<HTMLElement | null>(null);
  const shouldAutoScrollRef = useRef<boolean>(false);

  const activeChat = useMemo(
    () => chats.find((c) => c.id === activeChatId) ?? null,
    [chats, activeChatId],
  );

  const deleteTargetChat = useMemo(
    () => chats.find((c) => c.id === deleteTargetId) ?? null,
    [chats, deleteTargetId],
  );

  const sharedSnapshot = useMemo<PublishedSnapshot | null>(() => {
    if (!shareId) return null;
    const all = readStorage<PublishedSnapshot[]>(STORAGE_KEYS.published, []);
    return all.find((s) => s.id === shareId) ?? null;
  }, [shareId]);

  const showToast = useCallback((text: string, type: 'error' | 'info' = 'info') => {
    setToast({ text, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(t);
  }, [toast]);

  // Sync theme class with <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_KEYS.theme, theme);
    } catch {}
  }, [theme]);

  // Persist user data safely (strip heavy base64 payloads from localStorage)
  useEffect(() => {
    try {
      const compactChats = chats.map((chat) => ({
        ...chat,
        messages: chat.messages.map((m) => ({
          ...m,
          isStreaming: false,
          attachments: m.attachments?.map(({ base64Data: _b, ...rest }) => rest),
        })),
      }));
      localStorage.setItem(STORAGE_KEYS.chats, JSON.stringify(compactChats));
    } catch {
      // Ignore storage quota gracefully
    }
  }, [chats]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.snow, JSON.stringify(snowEnabled));
      localStorage.setItem(STORAGE_KEYS.saved, JSON.stringify(savedAnswers));
      localStorage.setItem(STORAGE_KEYS.style, JSON.stringify(style));
      localStorage.setItem(STORAGE_KEYS.customInstruction, JSON.stringify(customInstruction));
      localStorage.setItem(STORAGE_KEYS.memoryEnabled, JSON.stringify(memoryEnabled));
      localStorage.setItem(STORAGE_KEYS.memoryNotes, JSON.stringify(memoryNotes));
    } catch {}
  }, [snowEnabled, savedAnswers, style, customInstruction, memoryEnabled, memoryNotes]);

  // Scroll to top when opening/switching chats; scroll smoothly to bottom only on new sends/streaming
  useEffect(() => {
    if (shouldAutoScrollRef.current || isGenerating) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
      if (!isGenerating) {
        shouldAutoScrollRef.current = false;
      }
    }
  }, [activeChat?.messages.length, isGenerating]);

  useEffect(() => {
    if (!shouldAutoScrollRef.current && mainScrollRef.current) {
      mainScrollRef.current.scrollTop = 0;
    }
  }, [activeChatId]);

  const stopSpeaking = useCallback(() => {
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
      audioPlayerRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingMessageId(null);
    setTtsLoadingId(null);
  }, []);

  const stopVoiceRecording = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {}
    }
    setIsRecording(false);
  }, []);

  const handleStopGeneration = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsGenerating(false);
    setChats((prev) =>
      prev.map((c) => ({
        ...c,
        messages: c.messages.map((m) => (m.isStreaming ? { ...m, isStreaming: false } : m)),
      })),
    );
  }, []);

  const handleNewChat = useCallback(() => {
    setActiveChatId(null);
    setInput('');
    setAttachments([]);
    setTimeout(() => composerRef.current?.focus(), 20);
  }, []);

  // Global keyboard shortcuts (Ctrl+N / Alt+N, Ctrl+D, Esc)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (deleteTargetId) {
          setDeleteTargetId(null);
        } else if (publishOpen) {
          setPublishOpen(false);
        } else if (styleMemoryOpen) {
          setStyleMemoryOpen(false);
        } else if (shortcutsOpen) {
          setShortcutsOpen(false);
        } else if (mobileMenuOpen) {
          setMobileMenuOpen(false);
        } else if (isRecording) {
          stopVoiceRecording();
        } else if (isGenerating) {
          handleStopGeneration();
        } else if (speakingMessageId) {
          stopSpeaking();
        } else if (searchQuery) {
          setSearchQuery('');
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        handleNewChat();
        return;
      }

      if (e.altKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        handleNewChat();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        if (activeChatId) {
          e.preventDefault();
          setDeleteTargetId(activeChatId);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeChatId,
    deleteTargetId,
    handleNewChat,
    handleStopGeneration,
    isGenerating,
    isRecording,
    mobileMenuOpen,
    publishOpen,
    searchQuery,
    shortcutsOpen,
    speakingMessageId,
    stopSpeaking,
    stopVoiceRecording,
    styleMemoryOpen,
  ]);

  const streamAssistantReply = useCallback(
    async (
      targetChatId: string,
      historyMessages: ChatMessage[],
      assistantMsgId: string,
      activeMode: ChatMode,
    ) => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      setIsGenerating(true);

      const systemInstruction = buildSystemInstruction({
        mode: activeMode,
        style,
        customInstruction,
        memoryEnabled,
        memoryNotes,
      });

      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            mode: activeMode,
            systemInstruction,
            messages: historyMessages
              .filter((m) => !m.isError)
              .map((m) => ({
                role: m.role,
                content: m.content,
                attachments: m.attachments
                  ?.filter((a) => Boolean(a.base64Data))
                  .map((a) => ({
                    name: a.name,
                    mimeType: a.mimeType,
                    category: a.category,
                    base64Data: a.base64Data,
                  })),
              })),
          }),
        });

        if (!res.ok || !res.body) {
          const data = await res.json().catch(() => ({}));
          throw new Error(toFriendlyErrorMessage(data?.error || res.statusText));
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = '';
        let accumulatedText = '';
        let accumulatedThought = '';
        let streamError: string | null = null;

        const processSseChunk = (chunk: string) => {
          const lines = chunk.split('\n');
          let eventType = 'message';
          let dataStr = '';
          for (const rawLine of lines) {
            const line = rawLine.trimEnd();
            if (line.startsWith('event:')) {
              eventType = line.slice(6).trim();
            } else if (line.startsWith('data:')) {
              dataStr += line.slice(5).trim();
            }
          }
          if (!dataStr) return;

          try {
            const payload = JSON.parse(dataStr);
            if (eventType === 'delta' && typeof payload.text === 'string') {
              accumulatedText += payload.text;
              setChats((prev) =>
                prev.map((c) =>
                  c.id === targetChatId
                    ? {
                        ...c,
                        updatedAt: Date.now(),
                        messages: c.messages.map((m) =>
                          m.id === assistantMsgId
                            ? { ...m, content: accumulatedText, isStreaming: true }
                            : m,
                        ),
                      }
                    : c,
                ),
              );
            } else if (eventType === 'thought' && typeof payload.text === 'string') {
              accumulatedThought += payload.text;
              setChats((prev) =>
                prev.map((c) =>
                  c.id === targetChatId
                    ? {
                        ...c,
                        messages: c.messages.map((m) =>
                          m.id === assistantMsgId
                            ? { ...m, thought: accumulatedThought }
                            : m,
                        ),
                      }
                    : c,
                ),
              );
            } else if (eventType === 'error') {
              streamError = toFriendlyErrorMessage(payload.message);
            }
          } catch {
            // Ignore malformed partial SSE frames
          }
        };

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const chunks = buffer.split(/\r?\n\r?\n/);
          buffer = chunks.pop() || '';

          for (const chunk of chunks) {
            processSseChunk(chunk);
          }
        }

        if (buffer.trim()) {
          processSseChunk(buffer);
        }

        const finalError = streamError as string | null;
        if (finalError) {
          setChats((prev) =>
            prev.map((c) =>
              c.id === targetChatId
                ? {
                    ...c,
                    messages: c.messages.map((m) =>
                      m.id === assistantMsgId
                        ? {
                            ...m,
                            content: finalError,
                            isError: true,
                            isStreaming: false,
                          }
                        : m,
                    ),
                  }
                : c,
            ),
          );
        } else {
          setChats((prev) =>
            prev.map((c) =>
              c.id === targetChatId
                ? {
                    ...c,
                    updatedAt: Date.now(),
                    messages: c.messages.map((m) =>
                      m.id === assistantMsgId
                        ? {
                            ...m,
                            content:
                              accumulatedText ||
                              'Ответ получился пустым. Попробуйте уточнить вопрос.',
                            isError: !accumulatedText,
                            isStreaming: false,
                          }
                        : m,
                    ),
                  }
                : c,
            ),
          );
        }
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
        const friendly = toFriendlyErrorMessage(err);
        setChats((prev) =>
          prev.map((c) =>
            c.id === targetChatId
              ? {
                  ...c,
                  messages: c.messages.map((m) =>
                    m.id === assistantMsgId
                      ? { ...m, content: friendly, isError: true, isStreaming: false }
                      : m,
                  ),
                }
              : c,
          ),
        );
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
        setIsGenerating(false);
      }
    },
    [customInstruction, memoryEnabled, memoryNotes, style],
  );

  const handleSend = useCallback(
    async (overridePrompt?: string, overrideMode?: ChatMode) => {
      const text = (overridePrompt ?? input).trim();
      const sendAttachments = overridePrompt ? [] : attachments;
      const usedMode = overrideMode ?? mode;

      if ((!text && sendAttachments.length === 0) || isGenerating) return;

      const userMsg: ChatMessage = {
        id: generateId('msg'),
        role: 'user',
        content: text || 'Разбери прикреплённые файлы.',
        attachments: sendAttachments.length > 0 ? sendAttachments : undefined,
        createdAt: Date.now(),
      };

      const assistantMsgId = generateId('msg');
      const placeholderMsg: ChatMessage = {
        id: assistantMsgId,
        role: 'assistant',
        content: '',
        mode: usedMode,
        isStreaming: true,
        createdAt: Date.now(),
      };

      let targetChatId = activeChatId;
      let historyForRequest: ChatMessage[] = [];

      if (!targetChatId || !chats.some((c) => c.id === targetChatId)) {
        const newChat: ChatSession = {
          id: generateId('chat'),
          title: createChatTitle(userMsg.content),
          pinned: false,
          mode: usedMode,
          messages: [userMsg, placeholderMsg],
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        targetChatId = newChat.id;
        historyForRequest = [userMsg];
        setChats((prev) => [newChat, ...prev]);
        setActiveChatId(newChat.id);
      } else {
        const current = chats.find((c) => c.id === targetChatId)!;
        historyForRequest = [...current.messages, userMsg];
        setChats((prev) =>
          prev.map((c) =>
            c.id === targetChatId
              ? {
                  ...c,
                  mode: usedMode,
                  updatedAt: Date.now(),
                  messages: [...c.messages, userMsg, placeholderMsg],
                }
              : c,
          ),
        );
      }

      if (!overridePrompt) {
        setInput('');
        setAttachments([]);
      }
      if (overrideMode) {
        setMode(overrideMode);
      }
      shouldAutoScrollRef.current = true;

      await streamAssistantReply(targetChatId, historyForRequest, assistantMsgId, usedMode);
    },
    [activeChatId, attachments, chats, input, isGenerating, mode, streamAssistantReply],
  );

  const handleRegenerate = useCallback(
    async (targetMessage: ChatMessage) => {
      if (!activeChat || isGenerating) return;
      const idx = activeChat.messages.findIndex((m) => m.id === targetMessage.id);
      if (idx < 0) return;

      const historyUpToPrompt = activeChat.messages.slice(0, idx).filter((m) => !m.isError);
      if (historyUpToPrompt.length === 0) return;

      const assistantMsgId = generateId('msg');
      const placeholderMsg: ChatMessage = {
        id: assistantMsgId,
        role: 'assistant',
        content: '',
        mode,
        isStreaming: true,
        createdAt: Date.now(),
      };

      setChats((prev) =>
        prev.map((c) =>
          c.id === activeChat.id
            ? {
                ...c,
                mode,
                updatedAt: Date.now(),
                messages: [...historyUpToPrompt, placeholderMsg],
              }
            : c,
        ),
      );

      await streamAssistantReply(activeChat.id, historyUpToPrompt, assistantMsgId, mode);
    },
    [activeChat, isGenerating, mode, streamAssistantReply],
  );

  const handleAddFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      if (attachments.length + files.length > 6) {
        showToast('За один раз можно прикрепить не более 6 файлов.', 'error');
        return;
      }

      for (const file of files) {
        const validation = validateAttachment(file);
        if (!validation.ok) {
          showToast(validation.error, 'error');
          continue;
        }
        try {
          const dataUrl = await readFileAsBase64(file);
          const item: AttachmentItem = {
            id: generateId('att'),
            name: file.name,
            mimeType: file.type || 'application/octet-stream',
            size: file.size,
            category: validation.category,
            base64Data: dataUrl,
            previewUrl: validation.category === 'image' ? dataUrl : undefined,
          };
          setAttachments((prev) => [...prev, item]);
        } catch {
          showToast('Не удалось прочитать выбранный файл. Попробуйте другой.', 'error');
        }
      }
    },
    [attachments.length, showToast],
  );

  const handleToggleVoice = useCallback(async () => {
    if (isRecording) {
      stopVoiceRecording();
      return;
    }

    // Prefer native Web Speech API when available for instant live Russian transcript
    const SpeechRec =
      typeof window !== 'undefined'
        ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
        : null;

    if (SpeechRec) {
      try {
        const rec = new SpeechRec();
        rec.lang = 'ru-RU';
        rec.interimResults = true;
        rec.continuous = true;
        const baseText = input.trim();

        rec.onresult = (event: any) => {
          let finalTranscript = '';
          let interimTranscript = '';
          for (let i = 0; i < event.results.length; i++) {
            const res = event.results[i];
            if (res.isFinal) {
              finalTranscript += res[0].transcript;
            } else {
              interimTranscript += res[0].transcript;
            }
          }
          const combined = [baseText, finalTranscript, interimTranscript]
            .filter(Boolean)
            .join(' ')
            .replace(/\s+/g, ' ');
          setInput(combined);
        };

        rec.onerror = (ev: any) => {
          setIsRecording(false);
          recognitionRef.current = null;
          if (ev?.error === 'not-allowed') {
            showToast(
              'Доступ к микрофону закрыт. Разрешите его в настройках браузера и попробуйте снова.',
              'error',
            );
          }
        };

        rec.onend = () => {
          setIsRecording(false);
          recognitionRef.current = null;
        };

        recognitionRef.current = rec;
        rec.start();
        setIsRecording(true);
        return;
      } catch {
        // Fall through to MediaRecorder fallback
      }
    }

    // Fallback: record audio via MediaRecorder -> /api/transcribe
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        showToast('Ваш браузер не поддерживает голосовой ввод.', 'error');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size < 200) return;

        setIsTranscribing(true);
        try {
          const reader = new FileReader();
          const base64: string = await new Promise((resolve, reject) => {
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = () => reject(new Error('read error'));
            reader.readAsDataURL(blob);
          });
          const res = await fetch('/api/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ audioBase64: base64, mimeType: blob.type }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data?.error);
          if (data?.text) {
            setInput((prev) => [prev.trim(), data.text.trim()].filter(Boolean).join(' '));
          }
        } catch (err) {
          showToast(toFriendlyErrorMessage(err), 'error');
        } finally {
          setIsTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch (err) {
      showToast(toFriendlyErrorMessage(err), 'error');
    }
  }, [input, isRecording, showToast, stopVoiceRecording]);

  const handleToggleSpeak = useCallback(
    async (msg: ChatMessage) => {
      if (speakingMessageId === msg.id) {
        stopSpeaking();
        return;
      }
      stopSpeaking();
      setTtsLoadingId(msg.id);

      try {
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: msg.content }),
        });
        if (!res.ok) throw new Error('tts fallback');
        const data = await res.json();
        if (!data?.audioBase64) throw new Error('tts fallback');

        const audio = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
        audioPlayerRef.current = audio;
        setTtsLoadingId(null);
        setSpeakingMessageId(msg.id);
        audio.onended = () => stopSpeaking();
        audio.onerror = () => stopSpeaking();
        await audio.play();
      } catch {
        // Clean browser speech synthesis fallback for Russian voice-over
        setTtsLoadingId(null);
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          const clean = msg.content.replace(/```[\s\S]*?```/g, '').replace(/[#*_`>]/g, '');
          const utterance = new SpeechSynthesisUtterance(clean.slice(0, 1200));
          utterance.lang = 'ru-RU';
          utterance.rate = 1.02;
          utterance.onend = () => stopSpeaking();
          utterance.onerror = () => stopSpeaking();
          setSpeakingMessageId(msg.id);
          window.speechSynthesis.speak(utterance);
        } else {
          showToast('Озвучка сейчас недоступна в этом браузере.', 'error');
        }
      }
    },
    [showToast, speakingMessageId, stopSpeaking],
  );

  const handleCopyText = useCallback(
    async (text: string) => {
      const ok = await copyTextSafely(text);
      if (ok) {
        showToast('Скопировано в буфер обмена', 'info');
      } else {
        showToast('Не удалось скопировать текст. Выделите его вручную.', 'error');
      }
    },
    [showToast],
  );

  const handleToggleSave = useCallback(
    (msg: ChatMessage) => {
      if (!activeChat) return;
      const existing = savedAnswers.find((s) => s.messageId === msg.id);
      if (existing) {
        setSavedAnswers((prev) => prev.filter((s) => s.messageId !== msg.id));
        showToast('Ответ убран из сохранённых', 'info');
      } else {
        const entry: SavedAnswer = {
          id: generateId('saved'),
          chatId: activeChat.id,
          chatTitle: activeChat.title,
          messageId: msg.id,
          content: msg.content,
          savedAt: Date.now(),
        };
        setSavedAnswers((prev) => [entry, ...prev]);
        showToast('Ответ сохранён в раздел «Сохранённые»', 'info');
      }
    },
    [activeChat, savedAnswers, showToast],
  );

  const handleTogglePin = useCallback((chatId: string) => {
    setChats((prev) =>
      prev.map((c) => (c.id === chatId ? { ...c, pinned: !c.pinned } : c)),
    );
  }, []);

  const handleRenameChat = useCallback((chatId: string, newTitle: string) => {
    const cleaned = newTitle.trim().slice(0, 80);
    if (!cleaned) return;
    setChats((prev) =>
      prev.map((c) => (c.id === chatId ? { ...c, title: cleaned } : c)),
    );
  }, []);

  const handleConfirmDelete = useCallback(() => {
    if (!deleteTargetId) return;
    setChats((prev) => {
      const next = prev.filter((c) => c.id !== deleteTargetId);
      if (activeChatId === deleteTargetId) {
        setActiveChatId(next[0]?.id ?? null);
      }
      return next;
    });
    setDeleteTargetId(null);
    showToast('Чат удалён', 'info');
  }, [activeChatId, deleteTargetId, showToast]);

  const handleSaveSnapshot = useCallback((snapshot: PublishedSnapshot) => {
    const existing = readStorage<PublishedSnapshot[]>(STORAGE_KEYS.published, []);
    try {
      localStorage.setItem(STORAGE_KEYS.published, JSON.stringify([snapshot, ...existing.slice(0, 20)]));
    } catch {}
  }, []);

  // Read-only published snapshot view when opened via ?share=<id>
  if (shareId) {
    return (
      <div className="winter-backdrop relative min-h-screen bg-[#f5f7fb] text-[#0f1824] dark:bg-[#090f17] dark:text-[#f1f5f9]">
        <SnowCanvas theme={theme} enabled={snowEnabled} />
        <div className="relative z-10 mx-auto max-w-[760px] px-4 py-8 sm:px-6 sm:py-12">
          <div className="mb-6 flex items-center justify-between gap-4">
            <a
              href={window.location.pathname}
              className="inline-flex items-center gap-2 text-sm font-medium text-[#185745] hover:underline dark:text-[#d8ae5e]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Вернуться в MannyGPT</span>
            </a>
            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              aria-label="Сменить тему оформления"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#d9e1ec] bg-white dark:border-[#1e2c3f] dark:bg-[#0f1723]"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-[#d8ae5e]" />
              ) : (
                <Moon className="h-4 w-4 text-[#185745]" />
              )}
            </button>
          </div>

          {sharedSnapshot ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[#d9e1ec] bg-white p-6 dark:border-[#1e2c3f] dark:bg-[#0f1723]">
                <div className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#185745] dark:text-[#d8ae5e]">
                  <Snowflake className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Опубликованный снимок MannyGPT</span>
                </div>
                <h1 className="text-2xl font-semibold tracking-tight">{sharedSnapshot.title}</h1>
              </div>

              {sharedSnapshot.messages.map((m, idx) => (
                <article
                  key={idx}
                  className="rounded-2xl border border-[#d9e1ec] bg-white p-5 dark:border-[#1e2c3f] dark:bg-[#0f1723]"
                >
                  <div className="mb-2 text-xs font-semibold text-[#56677c] dark:text-[#8fa1b6]">
                    {m.role === 'user' ? 'Вы' : 'MannyGPT'}
                  </div>
                  {m.role === 'assistant' ? (
                    <MarkdownRenderer content={m.content} />
                  ) : (
                    <p className="text-[15px] leading-relaxed whitespace-pre-wrap">{m.content}</p>
                  )}
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-[#d9e1ec] bg-white p-8 text-center dark:border-[#1e2c3f] dark:bg-[#0f1723]">
              <h1 className="text-lg font-semibold">Снимок не найден</h1>
              <p className="mt-2 text-sm text-[#56677c] dark:text-[#8fa1b6]">
                Эта ссылка была создана в другом браузере или уже удалена.
              </p>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="winter-backdrop relative flex h-[100dvh] w-full overflow-hidden overscroll-none bg-[#f5f7fb] text-[#0f1824] dark:bg-[#090f17] dark:text-[#f1f5f9]">
      <SnowCanvas theme={theme} enabled={snowEnabled} />

      <Sidebar
        chats={chats}
        activeChatId={activeChatId}
        savedAnswers={savedAnswers}
        theme={theme}
        snowEnabled={snowEnabled}
        mobileOpen={mobileMenuOpen}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onSelectChat={(id) => {
          setActiveChatId(id);
          const found = chats.find((c) => c.id === id);
          if (found) setMode(found.mode);
        }}
        onNewChat={handleNewChat}
        onTogglePin={handleTogglePin}
        onRenameChat={handleRenameChat}
        onRequestDeleteChat={(id) => setDeleteTargetId(id)}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        onToggleSnow={() => setSnowEnabled((v) => !v)}
        onOpenStyleMemory={() => setStyleMemoryOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onDeleteSaved={(id) => setSavedAnswers((prev) => prev.filter((s) => s.id !== id))}
        onCopyText={handleCopyText}
      />

      {/* Main Workspace */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        {/* Clean compact top bar (<= 56px mobile friendly) */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[#d9e1ec]/80 bg-[#f5f7fb]/80 px-3 backdrop-blur-md dark:border-[#1a2636] dark:bg-[#090f17]/80 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Открыть меню чатов"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#3a4b5f] hover:bg-[#e8edf5] lg:hidden dark:text-[#aebdcf] dark:hover:bg-[#162233]"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>

            <div className="min-w-0">
              <div className="truncate text-[15px] font-semibold tracking-tight text-[#0f1824] dark:text-[#f8fafc]">
                {activeChat ? activeChat.title : 'Новый чат'}
              </div>
              <div className="hidden truncate text-[11.5px] text-[#6f8094] dark:text-[#788b9f] sm:block">
                {CHAT_MODE_META[mode].label} · {theme === 'dark' ? 'Новогодняя ночь' : 'Зимний снег'}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              aria-label={
                theme === 'dark'
                  ? 'Переключить на светлую тему Зимний снег'
                  : 'Переключить на тёмную тему Новогодняя ночь'
              }
              title={theme === 'dark' ? 'Включить «Зимний снег»' : 'Включить «Новогодняя ночь»'}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#d9e1ec] bg-white text-[#3a4b5f] transition-colors hover:bg-[#f0f3f8] dark:border-[#1e2c3f] dark:bg-[#0f1723] dark:text-[#d8ae5e] dark:hover:bg-[#162233]"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4 text-[#185745]" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setPublishOpen(true)}
              disabled={!activeChat || activeChat.messages.length === 0}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#0f1824] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#223246] disabled:opacity-40 dark:bg-[#e6edf5] dark:text-[#090f17] dark:hover:bg-white whitespace-nowrap shrink-0"
            >
              <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Опубликовать</span>
            </button>
          </div>
        </header>

        {/* Scrollable chat transcript or welcome hero */}
        <main ref={mainScrollRef} className="relative z-10 flex flex-1 flex-col overflow-y-auto">
          {!activeChat || activeChat.messages.length === 0 ? (
            <WelcomeView
              theme={theme}
              onSelectPrompt={(prompt, suggestedMode) => {
                setMode(suggestedMode);
                handleSend(prompt, suggestedMode);
              }}
            />
          ) : (
            <div className="mx-auto w-full max-w-[780px] flex-1 space-y-6 rounded-t-2xl px-4 py-6 sm:px-6 sm:py-8">
              {activeChat.messages.map((msg) => (
                <MessageBubble
                  key={msg.id}
                  message={msg}
                  isSaved={savedAnswers.some((s) => s.messageId === msg.id)}
                  isSpeaking={speakingMessageId === msg.id}
                  isTtsLoading={ttsLoadingId === msg.id}
                  isBusy={isGenerating}
                  onCopy={handleCopyText}
                  onToggleSave={handleToggleSave}
                  onToggleSpeak={handleToggleSpeak}
                  onRegenerate={handleRegenerate}
                />
              ))}
              <div ref={messagesEndRef} />
            </div>
          )}
        </main>

        {/* Composer */}
        <Composer
          value={input}
          onChange={setInput}
          onSend={() => handleSend()}
          onStop={handleStopGeneration}
          isGenerating={isGenerating}
          mode={mode}
          onModeChange={setMode}
          style={style}
          memoryEnabled={memoryEnabled}
          memoryCount={memoryNotes.length}
          onOpenStyleMemory={() => setStyleMemoryOpen(true)}
          attachments={attachments}
          onAddFiles={handleAddFiles}
          onRemoveAttachment={(id) =>
            setAttachments((prev) => prev.filter((a) => a.id !== id))
          }
          isRecording={isRecording}
          isTranscribing={isTranscribing}
          onToggleVoice={handleToggleVoice}
          composerRef={composerRef}
        />
      </div>

      {/* Inline Toast Feedback */}
      {toast && (
        <div
          role={toast.type === 'error' ? 'alert' : 'status'}
          className={`fixed bottom-28 left-1/2 z-50 flex max-w-[92vw] -translate-x-1/2 items-center gap-2.5 rounded-xl border px-4 py-2.5 text-sm shadow-lg ${
            toast.type === 'error'
              ? 'border-[#d9b4b4] bg-[#fdf5f5] text-[#7c2929] dark:border-[#4b272a] dark:bg-[#231416] dark:text-[#f0c0c0]'
              : 'border-[#d9e1ec] bg-white text-[#0f1824] dark:border-[#243449] dark:bg-[#141f2f] dark:text-[#f1f5f9]'
          }`}
        >
          {toast.type === 'error' && <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />}
          <span>{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Закрыть уведомление"
            className="ml-1 rounded-md p-0.5 opacity-70 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Modals */}
      <StyleMemoryModal
        open={styleMemoryOpen}
        style={style}
        customInstruction={customInstruction}
        memoryEnabled={memoryEnabled}
        memoryNotes={memoryNotes}
        onClose={() => setStyleMemoryOpen(false)}
        onStyleChange={setStyle}
        onCustomInstructionChange={setCustomInstruction}
        onMemoryEnabledChange={setMemoryEnabled}
        onAddMemoryNote={(text) =>
          setMemoryNotes((prev) => [{ id: generateId('mem'), text, createdAt: Date.now() }, ...prev])
        }
        onDeleteMemoryNote={(id) =>
          setMemoryNotes((prev) => prev.filter((n) => n.id !== id))
        }
        onClearMemory={() => setMemoryNotes([])}
      />

      <PublishModal
        open={publishOpen}
        chat={activeChat}
        theme={theme}
        onClose={() => setPublishOpen(false)}
        onSaveSnapshot={handleSaveSnapshot}
      />

      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      <DeleteChatModal
        open={Boolean(deleteTargetChat)}
        chatTitle={deleteTargetChat?.title || ''}
        onCancel={() => setDeleteTargetId(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
