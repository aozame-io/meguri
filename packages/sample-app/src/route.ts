/** Which page is seen. It stands in the address, so that a page can be linked to, and the way back of the browser works. */
import { useCallback, useEffect, useState } from 'preact/hooks';

const PLACES = ['board', 'database', 'flow', 'people'] as const;
type Place = (typeof PLACES)[number];
export type Route = {
  readonly part: Place;
  /** The one that is open. Without one, there is the list. */
  readonly id?: string | undefined;
  /** What is seen of it: without a word, what it is there for. */
  readonly view?: string | undefined;
  /** What is open in that. */
  readonly more?: readonly string[] | undefined;
};

export function linkTo({ part, id = '', view = '', more = [] }: Route): string {
  const words = [part, id, view, ...more].map(encodeURIComponent).join('/');
  return `#/${words.replace(/\/+$/u, '')}`;
}
function routeOf(hash: string): Route {
  const [first, id = '', view = '', ...more] = hash
    .replace(/^#\/?/u, '')
    .split('/')
    .map((word) => {
      try {
        return decodeURIComponent(word);
      } catch {
        // Somebody wrote it by hand
        return '';
      }
    });
  return {
    part: PLACES.find((one) => one === first) ?? 'board',
    ...(id !== '' && { id }),
    ...(view !== '' && { view }),
    ...(more.length > 0 && { more }),
  };
}

export function useRoute(): readonly [Route, (next: Route) => void] {
  const [route, setRoute] = useState(() => routeOf(location.hash));
  useEffect(() => {
    const read = (): void => setRoute(routeOf(location.hash));
    addEventListener('hashchange', read);
    // A link may have been pressed since the first drawing
    read();
    return () => removeEventListener('hashchange', read);
  }, []);
  const address = linkTo(route);
  // Another page begins at its top
  useEffect(() => scrollTo(0, 0), [address]);
  const go = useCallback((next: Route): void => {
    location.hash = linkTo(next);
    setRoute(next);
  }, []);
  return [route, go];
}
