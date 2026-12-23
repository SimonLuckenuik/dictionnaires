import { useCallback, useEffect, useRef, useState } from 'react';

/** What was on screen: the languages, the search text and the open word, if any. */
export interface Place {
  first: string;
  second: string;
  query: string;
  word?: string;
  lang?: string;
}

interface Mark {
  session: string;
  at: number;
}

/**
 * Back and forward between words, with the browser's own buttons too. The browser only stores a number:
 * the words stay in memory and disappear when the page is closed or reloaded (EXAM-5).
 */
export function useTrail(start: Place, onReturn: (place: Place) => void) {
  const session = useRef('');
  const places = useRef<Place[]>([start]);
  const [{ at, last }, setPosition] = useState({ at: 0, last: 0 });
  const returnTo = useRef(onReturn);
  returnTo.current = onReturn;

  const reset = useCallback((place: Place) => {
    session.current = String(Math.random());
    places.current = [place];
    history.replaceState({ session: session.current, at: 0 } satisfies Mark, '');
    setPosition({ at: 0, last: 0 });
  }, []);

  useEffect(() => {
    reset(places.current[0]!);
    const onPop = (e: PopStateEvent) => {
      const mark = e.state as Mark | null;
      const place = mark?.session === session.current ? places.current[mark.at] : undefined;
      if (!mark || !place) {
        // A step from before a reload or a reset: nothing is known about it any more.
        const { first, second } = places.current[0]!;
        const empty = { first, second, query: '' };
        reset(empty);
        returnTo.current(empty);
        return;
      }
      setPosition({ at: mark.at, last: places.current.length - 1 });
      returnTo.current(place);
    };
    addEventListener('popstate', onPop);
    return () => removeEventListener('popstate', onPop);
  }, [reset]);

  const visit = (place: Place) => {
    const next = at + 1;
    places.current = [...places.current.slice(0, next), place];
    history.pushState({ session: session.current, at: next } satisfies Mark, '');
    setPosition({ at: next, last: next });
  };

  return { visit, reset, canGoBack: at > 0, canGoForward: at < last };
}
