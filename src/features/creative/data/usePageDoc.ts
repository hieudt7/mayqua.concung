import { useEffect, useState } from 'react';
import type { ArtDocument } from '../painting/types';
import { cachedPage, loadPage } from './pages';

/** The page's document: instantly for hand-built pages, after a short load for converted ones; null if it does not exist. */
export function usePageDoc(id: string): ArtDocument | undefined | null {
  const [doc, setDoc] = useState<ArtDocument | undefined | null>(() => cachedPage(id));
  useEffect(() => {
    let alive = true;
    if (!cachedPage(id)) setDoc(undefined);
    loadPage(id).then((d) => alive && setDoc(d ?? null));
    return () => {
      alive = false;
    };
  }, [id]);
  return doc;
}
