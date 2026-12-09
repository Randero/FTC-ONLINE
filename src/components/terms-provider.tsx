'use client';

import { createContext, useContext, useMemo } from 'react';
import { createTerms, type Terms, type Vocabulary } from '@/lib/domain/terminology';

const TermsContext = createContext<Terms | null>(null);

/** Gives client components the place's own words. The vocabulary is plain data, so it crosses from server to client. */
export function TermsProvider({ vocabulary, children }: { vocabulary: Vocabulary; children: React.ReactNode }) {
  const terms = useMemo(() => createTerms(vocabulary), [vocabulary]);
  return <TermsContext.Provider value={terms}>{children}</TermsContext.Provider>;
}

export function useTerms(): Terms {
  const terms = useContext(TermsContext);
  if (!terms) throw new Error('useTerms must be used inside <TermsProvider>.');
  return terms;
}
