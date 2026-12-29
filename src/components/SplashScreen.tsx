import React, { useEffect, useState } from 'react';

interface SplashScreenProps {
  onComplete: () => void;
  durationMs?: number;
}

/**
 * Minimal Promise-driven entry screen displaying only the logo and DCP Analysis
 * before fading directly into the About page.
 */
export const SplashScreen: React.FC<SplashScreenProps> = ({
  onComplete,
  durationMs = 1500,
}) => {
  const [fading, setFading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let timerId: number | undefined;
    let fadeTimerId: number | undefined;

    const entryPromise = new Promise<void>((resolve) => {
      timerId = window.setTimeout(resolve, durationMs);
    });

    entryPromise.then(() => {
      if (cancelled) return;
      setFading(true);
      fadeTimerId = window.setTimeout(() => {
        if (!cancelled) onComplete();
      }, 300);
    });

    return () => {
      cancelled = true;
      if (timerId !== undefined) window.clearTimeout(timerId);
      if (fadeTimerId !== undefined) window.clearTimeout(fadeTimerId);
    };
  }, [durationMs, onComplete]);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="DCP Analysis"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-white px-6 transition-opacity duration-300 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="flex flex-col items-center text-center">
        <img
          src="/assets/aistudio/logo_06b6cd05.jpg"
          alt="DCP Analysis antenna logo"
          className="h-24 w-24 sm:h-28 sm:w-28 rounded-xl object-cover border border-slate-200 shadow-sm block"
        />

        <h1 className="mt-5 text-3xl sm:text-4xl font-bold tracking-tight">
          <span className="text-[#1D4ED8]">DCP</span>{' '}
          <span className="text-[#0A0A0A]">Analysis</span>
        </h1>
      </div>
    </div>
  );
};
