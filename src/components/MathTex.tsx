import React, { useEffect, useRef } from 'react';
import katex from 'katex';

interface MathTexProps {
  tex: string;
  display?: boolean;
  className?: string;
}

/**
 * Renders LaTeX mathematical expressions using KaTeX directly into a DOM node
 * (no raw HTML injection).
 */
export const MathTex: React.FC<MathTexProps> = ({
  tex,
  display = false,
  className = '',
}) => {
  const ref = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    katex.render(tex, el, {
      displayMode: display,
      throwOnError: false,
      strict: 'ignore',
    });
  }, [tex, display]);

  return (
    <span
      ref={ref}
      className={`${display ? 'block overflow-x-auto' : 'inline'} ${className}`}
      aria-label={tex}
    />
  );
};
