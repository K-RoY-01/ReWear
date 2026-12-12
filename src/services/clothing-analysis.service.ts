/**
 * Clothing lifecycle analysis.
 *
 * API mode  → POST {VITE_API_BASE_URL}/api/ai/analyze-clothing
 * Demo mode → deterministic sample heuristics (see src/mocks/heuristics.ts)
 *
 * Both paths return the same `ClothingAnalysisResponse`, and every demo result
 * is tagged `source: 'demo'` so the UI can label it honestly.
 */
import { config } from '@/constants/config';
import { apiClient, resolveAssetUrl } from '@/lib/api-client';
import { nowIso, uid } from '@/lib/utils';
import { endpoints } from '@/services/http/endpoints';
import { latency, writeDb } from '@/services/demo/db';
import { runDemoAnalysis } from '@/mocks/heuristics';
import { currentUserId } from '@/services/session';
import type { ClothingAnalysis, ClothingAnalysisResponse } from '@/types';

export interface AnalyzeInput {
  imageUrl: string;
  imageName?: string;
  description?: string;
  categoryHint?: string;
}

export const clothingAnalysisService = {
  async analyze(input: AnalyzeInput): Promise<ClothingAnalysisResponse> {
    if (!config.isDemo) {
      const response = await apiClient.post<ClothingAnalysisResponse>(
        endpoints.ai.analyzeClothing,
        {
          imageUrl: input.imageUrl,
          imageName: input.imageName,
          description: input.description,
          categoryHint: input.categoryHint,
        },
        { timeoutMs: config.timeouts.ai },
      );
      validateAnalysis(response.analysis);
      // `confidence` may arrive without an `overall` key from the API; the UI
      // reads per-field values, so no remapping is required beyond the label.
      return {
        analysis: response.analysis,
        source: response.source ?? 'backend',
        engine: response.engine ?? 'Backend AI service',
      };
    }

    await latency();
    const analysis = runDemoAnalysis({ imageName: input.imageName, description: input.description });
    return {
      analysis,
      source: 'demo',
      engine: analysis.engineLabel,
    };
  },

  /** Persists a reviewed analysis and records the corresponding activity. */
  async saveAnalysis(itemId: string | null, analysis: ClothingAnalysis) {
    if (!config.isDemo) {
      if (!itemId) return null;
      // Confirming attaches the reviewed analysis to an existing wardrobe item;
      // the item itself is created first by the caller via wardrobeService.create.
      return resolveAssetUrl(
        await apiClient.post('/ai/analyze-clothing/confirm', { itemId, analysis }),
      );
    }
    await latency();
    writeDb((db) => {
      if (itemId) {
        const item = db.wardrobe.find((entry) => entry.id === itemId && entry.ownerId === currentUserId());
        if (item) {
          item.analysis = analysis;
          item.category = analysis.category;
          item.color = analysis.color;
          item.colorFamily = analysis.colorFamily;
          item.pattern = analysis.pattern;
          item.condition = analysis.condition;
          item.material = analysis.material;
        }
      }
      db.activities.unshift({
        id: uid('act'),
        ownerId: currentUserId(),
        type: 'Clothing analysed',
        itemId,
        itemName: analysis.category,
        date: nowIso(),
        status: 'Logged',
        details: `Lifecycle analysis recommended: ${analysis.recommendation}.`,
        origin: 'user activity',
      });
      return true;
    });
    return { ok: true };
  },
};

/** Runtime validation for responses coming from a backend we do not control. */
function validateAnalysis(analysis: ClothingAnalysis | undefined): asserts analysis is ClothingAnalysis {
  if (!analysis || typeof analysis !== 'object') {
    throw new Error('The analysis service returned an empty response.');
  }
  if (!analysis.recommendation || !analysis.category) {
    throw new Error('The analysis response was missing required fields.');
  }
  if (!Array.isArray(analysis.observations)) {
    throw new Error('The analysis response had an invalid observations list.');
  }
}
