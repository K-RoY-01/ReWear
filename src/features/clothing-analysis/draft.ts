/**
 * The analyzer writes its result to a short-lived draft so the result page can
 * survive a refresh. Drafts are intentionally session-scoped: they are working
 * state, not application data.
 */
import type { ClothingAnalysis } from '@/types';

export interface AnalyzerDraft {
  /** Set when the analysis started from an existing wardrobe item ("Re-analyze"). */
  itemId?: string;
  imageUrl: string;
  imageName?: string;
  description?: string;
  analysis: ClothingAnalysis;
  engine: string;
  source: 'demo' | 'backend';
  createdAt: string;
}

const KEY = 'rewear.analyzer.draft';

export function saveDraft(draft: AnalyzerDraft) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(draft));
  } catch {
    /* storage may be full — the result page will fall back to an empty state */
  }
}

export function readDraft(): AnalyzerDraft | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AnalyzerDraft;
    if (!parsed?.analysis || !parsed.imageUrl) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearDraft() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* noop */
  }
}
