import type { ReactNode } from 'react';

/**
 * A group whose children ease in one after another (60 ms apart) as they scroll
 * into view. Use it on grids of cards. Sections already ease in on their own
 * (`src/lib/entrances.ts`); this only marks where a stagger should run.
 */
export function Reveal({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={className} data-rv="group">
      {children}
    </div>
  );
}
