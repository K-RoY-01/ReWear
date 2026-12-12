/**
 * AI Clothing Lifecycle Analyzer.
 *
 * Flow: upload (Cloudinary/disk) → OpenAI vision → Zod-validated structured
 * analysis → (user reviews) → confirm → ClothingItem + ClothingAnalysis rows.
 *
 * The provider is never called from the client, the model is configurable, and
 * when no key is configured the response is explicitly marked as demo data.
 */
import { prisma } from '../config/prisma';
import { config } from '../config/env';
import { logger } from '../utils/logger';
import {
  AppError,
  aiInvalidResponse,
  badRequest,
  forbidden,
  notFound,
  uploadFailed,
} from '../utils/errors';
import { clothingAnalysisSchema, extractJson, type AiClothingAnalysis } from '../ai/schemas';
import {
  CLOTHING_ANALYSIS_SYSTEM,
  buildClothingAnalysisPrompt,
} from '../ai/prompts';
import { requestVisionCompletion } from '../integrations/openai.client';
import { toProviderImageUrl } from '../integrations/image-source';
import {
  FALLBACK_ENGINE_LABEL,
  runFallbackAnalysis,
} from '../ai/fallback-engine';
import {
  categoryMap,
  colorFamilyMap,
  conditionMap,
  lifeCycleActionMap,
  patternMap,
  styleTagMap,
} from '../utils/enums';
import { serializeAnalysis, serializeClothingItem, type ClothingItemWithRelations } from '../utils/serializers';
import * as notificationService from './notification.service';
import type { ClothingAnalysis, ClothingAnalysisResponse } from '../types/api';

export const OPENAI_ENGINE_LABEL = 'OpenAI vision model — server-side analysis';

export interface AnalyzeInput {
  userId: string;
  imageUrl: string;
  imageName?: string;
  description?: string;
  categoryHint?: string;
}

function toApiAnalysis(
  raw: AiClothingAnalysis,
  meta: { source: 'backend' | 'demo'; engineLabel: string },
): ClothingAnalysis {
  const recommended = raw.needsReview ? 'Needs Manual Review' : raw.recommendedAction;

  return {
    id: `draft_${Date.now()}`,
    category: raw.category,
    color: raw.color,
    colorFamily: raw.colorFamily,
    pattern: raw.pattern,
    style: raw.style,
    material: raw.possibleMaterial,
    condition: raw.condition,
    confidence: {
      ...raw.confidence,
      overall: raw.overallConfidence,
    },
    observations: raw.visibleIssues.map((issue) => ({
      label: issue.label,
      severity: issue.severity,
      detail: issue.detail,
      confidence: issue.confidence,
    })),
    recommendation: recommended as ClothingAnalysis['recommendation'],
    explanation: raw.needsReview
      ? `${raw.reviewReason ?? 'This photo could not be analysed confidently.'} ${raw.recommendationReason}`.trim()
      : raw.recommendationReason,
    alternativeActions: raw.alternativeActions as ClothingAnalysis['alternativeActions'],
    analysedAt: new Date().toISOString(),
    source: meta.source,
    engineLabel: meta.engineLabel,
  } as ClothingAnalysis;
}

/** Path part of a URL, so "/uploads/x.jpg" and "http://localhost:5000/uploads/x.jpg" match. */
function asPath(url: string): string {
  try {
    return new URL(url, 'http://rewear.invalid').pathname;
  } catch {
    return url;
  }
}

/**
 * The image must be one this user actually owns — no arbitrary remote URLs (which would let anyone
 * use the analysis endpoint as a proxy for someone else's image).
 *
 * Ownership can be established two ways: the photo was uploaded through the analyzer, or it is the
 * photo already attached to one of the user's wardrobe items. The second case is what makes
 * "Re-analyze" possible without re-uploading, and it covers seeded and previously imported items
 * that have no separate upload record.
 */
export async function analyze(input: AnalyzeInput): Promise<ClothingAnalysisResponse> {
  const asset = await prisma.uploadAsset.findFirst({
    where: { userId: input.userId, url: input.imageUrl },
    select: { id: true, mimeType: true },
  });

  if (!asset) {
    const wanted = asPath(input.imageUrl);
    const owned = await prisma.clothingItem.findMany({
      where: { userId: input.userId },
      select: { imageUrl: true },
    });
    const fromWardrobe = owned.some((item) => item.imageUrl && asPath(item.imageUrl) === wanted);
    if (!fromWardrobe) {
      throw badRequest('Upload the photo through ReWear before analysing it.');
    }
  }

  if (config.ai.enabled) {
    /*
     * Resolve the image *before* calling the provider, and treat "cannot read the
     * stored file" as an upload problem. Otherwise a missing file is reported as
     * a provider outage, which sends people looking in the wrong place.
     */
    let providerImage: string;
    try {
      providerImage = (await toProviderImageUrl(input.imageUrl)).url;
    } catch (error) {
      logger.error({ err: error, imageUrl: input.imageUrl }, 'could not read stored image for AI');
      throw uploadFailed('That photo could not be read from storage. Please upload it again.');
    }

    try {
      const raw = await requestVisionCompletion({
        systemPrompt: CLOTHING_ANALYSIS_SYSTEM,
        userPrompt: buildClothingAnalysisPrompt({
          description: input.description,
          categoryHint: input.categoryHint,
        }),
        imageUrl: providerImage,
      });

      const parsed = clothingAnalysisSchema.safeParse(extractJson(raw));
      if (!parsed.success) {
        logger.warn({ issues: parsed.error.issues }, 'AI analysis failed schema validation');
        throw aiInvalidResponse(
          'The AI service returned a result we could not validate. Please try again or enter the details manually.',
        );
      }

      return {
        analysis: toApiAnalysis(parsed.data, {
          source: 'backend',
          engineLabel: `${OPENAI_ENGINE_LABEL} (${config.ai.model})`,
        }),
        source: 'backend',
        engine: `${OPENAI_ENGINE_LABEL} (${config.ai.model})`,
      };
    } catch (error) {
      /*
       * A configured-but-failing provider is a real problem and is logged as
       * such. If AI_FALLBACK_ON_ERROR is enabled we keep the product usable, but
       * never silently: the response is marked `source: "demo"` and the engine
       * label names the actual cause, so a sample result can never be mistaken
       * for a live model result.
       */
      logger.error({ err: error }, 'AI analysis failed');

      if (!config.ai.fallbackOnError) throw error;

      const reason =
        error instanceof AppError
          ? error.message.replace(/\.$/, '')
          : 'the provider did not respond';
      const label = `Sample heuristic engine — demo data, not a live AI model (live model unavailable: ${reason})`;
      const fallback = runFallbackAnalysis({
        imageName: input.imageName,
        description: input.description,
        categoryHint: input.categoryHint,
      });

      return {
        analysis: toApiAnalysis(fallback, { source: 'demo', engineLabel: label }),
        source: 'demo',
        engine: label,
      };
    }
  }

  const fallback = runFallbackAnalysis({
    imageName: input.imageName,
    description: input.description,
    categoryHint: input.categoryHint,
  });

  return {
    analysis: toApiAnalysis(fallback, { source: 'demo', engineLabel: FALLBACK_ENGINE_LABEL }),
    source: 'demo',
    engine: FALLBACK_ENGINE_LABEL,
  };
}

export interface ConfirmAnalysisInput {
  userId: string;
  itemId: string;
  analysis: ClothingAnalysis;
}

/**
 * Persists the user-reviewed analysis and mirrors the confirmed attributes onto
 * the clothing item itself. Runs in one transaction so the wardrobe row and its
 * analysis history can never disagree.
 */
export async function confirmAnalysis(input: ConfirmAnalysisInput) {
  const item = await prisma.clothingItem.findFirst({
    where: { id: input.itemId, userId: input.userId },
    select: { id: true, name: true },
  });
  if (!item) throw notFound('That item is not in your wardrobe.');

  const analysis = input.analysis;

  const row = await prisma.$transaction(async (tx) => {
    const created = await tx.clothingAnalysis.create({
      data: {
        clothingItemId: item.id,
        userId: input.userId,
        detectedCategory: categoryMap.toDb(analysis.category),
        detectedColor: analysis.color,
        detectedColorFamily: colorFamilyMap.toDb(analysis.colorFamily),
        detectedPattern: patternMap.toDb(analysis.pattern),
        detectedStyle: styleTagMap.toDb(analysis.style),
        possibleMaterial: analysis.material,
        apparentCondition: conditionMap.toDb(analysis.condition),
        visibleIssues: analysis.observations as unknown as object,
        recommendedAction: lifeCycleActionMap.toDb(analysis.recommendation),
        recommendationReason: analysis.explanation,
        confidence: analysis.confidence as unknown as object,
        alternativeActions: analysis.alternativeActions.map((action) => lifeCycleActionMap.toDb(action)),
        source: analysis.source === 'backend' ? 'OPENAI' : 'DEMO_FALLBACK',
        engineLabel: analysis.engineLabel,
        userConfirmed: true,
      },
    });

    await tx.clothingItem.update({
      where: { id: item.id },
      data: {
        category: categoryMap.toDb(analysis.category),
        color: analysis.color,
        colorFamily: colorFamilyMap.toDb(analysis.colorFamily),
        pattern: patternMap.toDb(analysis.pattern),
        style: [styleTagMap.toDb(analysis.style)],
        material: analysis.material,
        condition: conditionMap.toDb(analysis.condition),
        lifecycleStatus:
          analysis.recommendation === 'Needs Manual Review'
            ? 'IN_WARDROBE'
            : analysis.recommendation === 'Repair'
              ? 'NEEDS_REPAIR'
              : 'IN_WARDROBE',
      },
    });

    await notificationService.logActivity(tx, {
      userId: input.userId,
      activityType: 'CLOTHING_ANALYSED',
      description: `Recorded a lifecycle analysis for ${item.name}.`,
      clothingItemId: item.id,
      dedupeKey: `analysis:${created.id}`,
    });

    return created;
  });

  return {
    analysis: serializeAnalysis(row),
    item: serializeClothingItem(
      (await prisma.clothingItem.findUniqueOrThrow({
        where: { id: item.id },
        include: {
          analyses: { orderBy: { createdAt: 'desc' }, take: 1 },
          wearEvents: { orderBy: { wornAt: 'desc' }, take: 50 },
        },
      })) as ClothingItemWithRelations,
    ),
  };
}

export async function historyForItem(userId: string, itemId: string) {
  const item = await prisma.clothingItem.findFirst({
    where: { id: itemId, userId },
    select: { id: true },
  });
  if (!item) throw forbidden('That item is not in your wardrobe.');

  const rows = await prisma.clothingAnalysis.findMany({
    where: { clothingItemId: itemId, userId },
    orderBy: { createdAt: 'desc' },
  });
  return rows.map(serializeAnalysis);
}
