import { useEffect, useRef } from 'react';
import type { ThemeMode } from '../types/chat';

interface SnowCanvasProps {
  theme: ThemeMode;
  enabled: boolean;
}

interface Snowflake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  opacity: number;
  swayPhase: number;
  swaySpeed: number;
}

export function SnowCanvas({ theme, enabled }: SnowCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !enabled) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = 0;
    let height = 0;
    let flakes: Snowflake[] = [];

    const initFlakes = () => {
      const count = Math.min(54, Math.max(20, Math.round((width * height) / 32000)));
      flakes = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 0.8 + Math.random() * 1.9,
        vy: 0.24 + Math.random() * 0.52,
        vx: -0.1 + Math.random() * 0.2,
        opacity: theme === 'dark' ? 0.14 + Math.random() * 0.26 : 0.16 + Math.random() * 0.22,
        swayPhase: Math.random() * Math.PI * 2,
        swaySpeed: 0.007 + Math.random() * 0.011,
      }));
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      initFlakes();
    };

    const drawFrame = () => {
      if (document.hidden) {
        rafId = requestAnimationFrame(drawFrame);
        return;
      }

      ctx.clearRect(0, 0, width, height);
      const rgb = theme === 'dark' ? '235, 243, 255' : '110, 138, 170';

      for (const f of flakes) {
        if (!prefersReduced) {
          f.swayPhase += f.swaySpeed;
          f.x += f.vx + Math.sin(f.swayPhase) * 0.22;
          f.y += f.vy;

          if (f.y > height + 8) {
            f.y = -8;
            f.x = Math.random() * width;
          }
          if (f.x > width + 8) f.x = -8;
          if (f.x < -8) f.x = width + 8;
        }

        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${rgb}, ${f.opacity})`;
        ctx.fill();
      }

      if (!prefersReduced) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    resize();
    drawFrame();

    window.addEventListener('resize', resize);
    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [theme, enabled]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      data-testid="snow-canvas"
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0"
    />
  );
}
