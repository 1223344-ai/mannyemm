import { useState } from 'react';
import { ArrowUpRight, Snowflake } from 'lucide-react';
import type { ChatMode, ThemeMode } from '../types/chat';
import { CHAT_MODE_META } from '../types/chat';
import { STARTER_PROMPTS } from '../data/seedData';

interface WelcomeViewProps {
  theme: ThemeMode;
  onSelectPrompt: (prompt: string, mode: ChatMode) => void;
}

const NIGHT_IMAGE = '/src/assets/images/winter_night_hero_1797803091339.jpg';
const DAY_IMAGE = '/src/assets/images/winter_snow_day_1797803091080.jpg';

export function WelcomeView({ theme, onSelectPrompt }: WelcomeViewProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const heroSrc = theme === 'dark' ? NIGHT_IMAGE : DAY_IMAGE;

  return (
    <div className="mx-auto flex w-full max-w-[780px] flex-1 flex-col justify-center px-4 py-8 sm:px-6 sm:py-10">
      <div className="relative overflow-hidden rounded-2xl border border-[#d9e1ec] bg-white dark:border-[#1e2c3f] dark:bg-[#0f1723]">
        <div className="relative h-44 w-full sm:h-52">
          {!imgFailed ? (
            <img
              src={heroSrc}
              alt={theme === 'dark' ? 'Новогодний ночной лес со снегом' : 'Снежный зимний пейзаж'}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover object-bottom"
            />
          ) : (
            <div className="h-full w-full bg-gradient-to-br from-[#dce6f2] via-[#eef3f9] to-[#f8fafc] dark:from-[#0f1d30] dark:via-[#14253d] dark:to-[#1e2c3f]" />
          )}
          <div
            className={
              theme === 'dark'
                ? 'absolute inset-0 bg-gradient-to-t from-[#0f1723] via-[#0f1723]/55 to-[#090f17]/15'
                : 'absolute inset-0 bg-gradient-to-t from-white via-white/55 to-transparent'
            }
          />
          <div className="absolute inset-x-0 bottom-0 p-6 sm:p-7">
            <div className="mb-2 inline-flex items-center gap-2 text-xs font-medium text-[#185745] dark:text-[#d8ae5e]">
              <Snowflake className="h-4 w-4" aria-hidden="true" />
              <span>{theme === 'dark' ? 'Новогодняя ночь' : 'Зимний снег'}</span>
            </div>
            <h1 className="text-balance text-2xl font-semibold tracking-tight text-[#0f1824] dark:text-[#f8fafc] sm:text-3xl">
              Чем помочь сегодня?
            </h1>
            <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-[#435469] dark:text-[#a8b8cb]">
              Быстрые ответы, разбор фото, видео и документов, голосовой ввод и озвучка. Выберите идею ниже или напишите свой вопрос.
            </p>
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {STARTER_PROMPTS.map((item) => (
          <button
            key={item.title}
            type="button"
            onClick={() => onSelectPrompt(item.prompt, item.mode)}
            className="group flex flex-col items-start rounded-xl border border-[#d9e1ec] bg-white/85 p-4 text-left transition-all duration-150 hover:border-[#185745]/45 hover:bg-white dark:border-[#1e2c3f] dark:bg-[#0f1723]/85 dark:hover:border-[#d8ae5e]/45 dark:hover:bg-[#131e2d]"
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="text-sm font-medium text-[#0f1824] dark:text-[#f1f5f9]">
                {item.title}
              </span>
              <ArrowUpRight
                className="h-4 w-4 shrink-0 text-[#56677c] transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#185745] dark:text-[#8fa1b6] dark:group-hover:text-[#d8ae5e]"
                aria-hidden="true"
              />
            </div>
            <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-[#56677c] dark:text-[#8fa1b6]">
              {item.prompt}
            </p>
            <span className="mt-2.5 text-xs text-[#6f8094] dark:text-[#72849a]">
              {CHAT_MODE_META[item.mode].label}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
