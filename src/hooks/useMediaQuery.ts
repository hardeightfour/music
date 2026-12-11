import { useEffect, useState } from 'react';

/** True while the CSS media query matches; updates on rotate/resize. */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mql = window.matchMedia(query);
    const update = () => setMatches(mql.matches);
    update();
    mql.addEventListener('change', update);
    return () => mql.removeEventListener('change', update);
  }, [query]);
  return matches;
}

/** Wide enough for the full keyboard: a phone held sideways, a tablet or a laptop. */
export const WIDE_SCREEN = '(min-width: 600px)';
