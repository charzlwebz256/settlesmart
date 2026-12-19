import { useEffect } from 'react';
import { applyPageSeo, restoreSeo } from '@/lib/seo';

/**
 * Sets the title, description and Open Graph tags for the page that shares it.
 * Pages without it keep the global card from index.html.
 */
export default function usePageSeo({ title, description, path = '/' }) {
  useEffect(() => {
    applyPageSeo({ title, description, path });
    return () => restoreSeo();
  }, [title, description, path]);
}