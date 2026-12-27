import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSystemInstruction,
  buildTelegramShareUrl,
  createChatTitle,
  filterAndSortChats,
  formatChatAsMarkdown,
  formatFileSize,
  pluralizeMessages,
  toFriendlyErrorMessage,
  validateAttachment,
} from './chatHelpers';
import type { ChatSession } from '../types/chat';

test('pluralizeMessages uses correct Russian declensions', () => {
  assert.equal(pluralizeMessages(1), '1 сообщение');
  assert.equal(pluralizeMessages(2), '2 сообщения');
  assert.equal(pluralizeMessages(5), '5 сообщений');
  assert.equal(pluralizeMessages(11), '11 сообщений');
  assert.equal(pluralizeMessages(22), '22 сообщения');
});

test('toFriendlyErrorMessage hides technical codes and returns Russian text', () => {
  const r1 = toFriendlyErrorMessage('Error 429: RESOURCE_EXHAUSTED quota exceeded');
  assert.ok(!r1.includes('429'));
  assert.ok(!r1.toLowerCase().includes('resource_exhausted'));
  assert.ok(r1.includes('Слишком много запросов'));

  const r2 = toFriendlyErrorMessage('HTTP 500 {"error":"INTERNAL_SERVER_ERROR"}');
  assert.ok(!r2.includes('500'));
  assert.ok(!r2.includes('{'));
  assert.ok(r2.includes('Что-то пошло не так'));

  const r3 = toFriendlyErrorMessage('API_KEY_INVALID 403 PERMISSION_DENIED');
  assert.ok(!r3.includes('403'));
  assert.ok(!r3.includes('API_KEY'));
  assert.ok(r3.includes('временно недоступен'));

  const r4 = toFriendlyErrorMessage('Failed to fetch network timeout');
  assert.ok(r4.includes('подключение к интернету'));
});

test('filterAndSortChats pins key chats first and filters by content', () => {
  const chats: ChatSession[] = [
    {
      id: 'c1',
      title: 'Старый закреплённый',
      pinned: true,
      mode: 'smart',
      messages: [{ id: 'm1', role: 'user', content: 'план вечера', createdAt: 1 }],
      createdAt: 100,
      updatedAt: 100,
    },
    {
      id: 'c2',
      title: 'Свежий обычный',
      pinned: false,
      mode: 'fast',
      messages: [{ id: 'm2', role: 'user', content: 'рецепт глинтвейна', createdAt: 2 }],
      createdAt: 500,
      updatedAt: 500,
    },
    {
      id: 'c3',
      title: 'Другой чат',
      pinned: false,
      mode: 'deep',
      messages: [{ id: 'm3', role: 'assistant', content: 'итоги проекта', createdAt: 3 }],
      createdAt: 300,
      updatedAt: 300,
    },
  ];

  const all = filterAndSortChats(chats, '');
  assert.deepEqual(
    all.map((c) => c.id),
    ['c1', 'c2', 'c3'],
  );

  const searchContent = filterAndSortChats(chats, 'глинтвейна');
  assert.deepEqual(
    searchContent.map((c) => c.id),
    ['c2'],
  );
});

test('validateAttachment supports photo, video, pdf, office docs and enforces limits', () => {
  assert.deepEqual(
    validateAttachment({ name: 'snow.jpg', type: 'image/jpeg', size: 1024 }),
    { ok: true, category: 'image' },
  );
  assert.deepEqual(
    validateAttachment({ name: 'party.mp4', type: 'video/mp4', size: 5 * 1024 * 1024 }),
    { ok: true, category: 'video' },
  );
  assert.deepEqual(
    validateAttachment({ name: 'plan.pdf', type: 'application/pdf', size: 2048 }),
    { ok: true, category: 'pdf' },
  );
  assert.deepEqual(
    validateAttachment({ name: 'report.docx', type: '', size: 4096 }),
    { ok: true, category: 'office' },
  );
  assert.deepEqual(
    validateAttachment({ name: 'budget.xlsx', type: '', size: 4096 }),
    { ok: true, category: 'office' },
  );
  assert.deepEqual(
    validateAttachment({ name: 'slides.pptx', type: '', size: 4096 }),
    { ok: true, category: 'office' },
  );

  const badExt = validateAttachment({ name: 'program.exe', type: 'application/octet-stream', size: 100 });
  assert.equal(badExt.ok, false);

  const tooBig = validateAttachment({ name: 'huge.mp4', type: 'video/mp4', size: 30 * 1024 * 1024 });
  assert.equal(tooBig.ok, false);
});

test('buildSystemInstruction includes style, mode, custom notes and memory', () => {
  const prompt = buildSystemInstruction({
    mode: 'deep',
    style: 'concise',
    customInstruction: 'Всегда добавляй итог одной строкой.',
    memoryEnabled: true,
    memoryNotes: [{ id: '1', text: 'Пользователя зовут Дмитрий', createdAt: 1 }],
  });
  assert.ok(prompt.includes('Глубокий анализ'));
  assert.ok(prompt.includes('Краткий'));
  assert.ok(prompt.includes('Всегда добавляй итог одной строкой.'));
  assert.ok(prompt.includes('Пользователя зовут Дмитрий'));

  const noMemory = buildSystemInstruction({
    mode: 'fast',
    style: 'friendly',
    customInstruction: '',
    memoryEnabled: false,
    memoryNotes: [{ id: '1', text: 'Скрытая заметка', createdAt: 1 }],
  });
  assert.ok(!noMemory.includes('Скрытая заметка'));
});

test('createChatTitle, formatFileSize and formatChatAsMarkdown produce clean output', () => {
  assert.equal(createChatTitle('   Привет,   мир  '), 'Привет, мир');
  assert.equal(createChatTitle(''), 'Новый диалог');
  assert.ok(createChatTitle('Очень длинный заголовок вопроса про планы на новый год и зимнее путешествие').endsWith('…'));

  assert.equal(formatFileSize(512), '512 Б');
  assert.equal(formatFileSize(2048), '2 КБ');
  assert.equal(formatFileSize(2.5 * 1024 * 1024), '2.5 МБ');

  const md = formatChatAsMarkdown({
    id: 't1',
    title: 'Зимний план',
    pinned: false,
    mode: 'smart',
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
    messages: [
      { id: '1', role: 'user', content: 'Что приготовить?', createdAt: 1700000000000 },
      { id: '2', role: 'assistant', content: 'Запечённую форель и цитрусовый салат.', createdAt: 1700000000000 },
    ],
  });
  assert.ok(md.includes('# Зимний план'));
  assert.ok(md.includes('### Вы'));
  assert.ok(md.includes('### MannyGPT'));
});

test('buildTelegramShareUrl produces valid encoded t.me share URL', () => {
  const share = buildTelegramShareUrl('https://example.com/?share=abc', 'План 2027');
  assert.ok(share.startsWith('https://t.me/share/url?url='));
  assert.ok(share.includes(encodeURIComponent('https://example.com/?share=abc')));
  assert.ok(share.includes(encodeURIComponent('План 2027')));
});
