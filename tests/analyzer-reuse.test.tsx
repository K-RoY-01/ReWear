import { readFileSync } from 'node:fs';
import { describe, expect, it, beforeEach } from 'vitest';
import { readDraft, saveDraft, clearDraft } from '@/features/clothing-analysis/draft';
import type { ClothingAnalysis } from '@/types';

const analysis: ClothingAnalysis = {
  category: 'Tops',
  color: 'Light Blue',
  colorFamily: 'Blue',
  pattern: 'Solid',
  style: 'Casual',
  material: 'Cotton',
  condition: 'Excellent',
  confidence: { category: 0.9, color: 0.9, condition: 0.9, overall: 0.9 },
  observations: [],
  recommendation: 'Reuse',
  explanation: 'In good condition.',
  alternativeActions: [],
  analysedAt: new Date().toISOString(),
  source: 'backend',
  engineLabel: 'test',
} as unknown as ClothingAnalysis;

/**
 * "Re-analyze" must reuse the photo already stored with the item, and saving the new analysis must
 * update that item rather than adding a duplicate. The draft is what carries both facts from the
 * analyzer to the result page.
 */
describe('analyzer draft', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('remembers which item is being re-analysed', () => {
    saveDraft({
      itemId: 'item-42',
      imageUrl: '/uploads/top.jpg',
      analysis,
      engine: 'test',
      source: 'backend',
      createdAt: new Date().toISOString(),
    });
    expect(readDraft()?.itemId).toBe('item-42');
    expect(readDraft()?.imageUrl).toBe('/uploads/top.jpg');
  });

  it('leaves itemId undefined for a brand-new analysis', () => {
    saveDraft({
      imageUrl: '/uploads/new.jpg',
      analysis,
      engine: 'test',
      source: 'backend',
      createdAt: new Date().toISOString(),
    });
    expect(readDraft()?.itemId).toBeUndefined();
  });

  it('rejects a draft with no image, so the result page cannot render a broken review', () => {
    sessionStorage.setItem(
      'rewear.analyzer.draft',
      JSON.stringify({ analysis, engine: 'x', source: 'backend', createdAt: '' }),
    );
    expect(readDraft()).toBeNull();
  });

  it('clears the draft after saving', () => {
    saveDraft({ itemId: 'item-1', imageUrl: '/u.jpg', analysis, engine: 'x', source: 'backend', createdAt: '' });
    clearDraft();
    expect(readDraft()).toBeNull();
  });
});

describe('analyzer entry points', () => {
  /**
   * The header button was fixed first and this page had a second button in the empty state that was
   * missed — so it opens the analyzer with no photo. Any link from an item page must carry the item.
   */
  it('every analyzer link on the item page passes the item id', () => {
    const source = readFileSync('src/features/wardrobe/WardrobeItemPage.tsx', 'utf8');
    const bareLinks = source.match(/to="\/app\/analyzer"/g) ?? [];
    expect(bareLinks).toEqual([]);
    expect(source).toContain("to={`/app/analyzer?item=${itemId}`}");
  });
});
