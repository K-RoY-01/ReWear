/**
 * Service layer entry point.
 *
 * Every service resolves to either the REST adapter (when
 * `VITE_API_BASE_URL` is set) or the local demo adapter, behind identical
 * method signatures. Pages import from here and never branch on mode.
 */
export { authService, AuthError } from './auth.service';
export { wardrobeService } from './wardrobe.service';
export { clothingAnalysisService } from './clothing-analysis.service';
export { outfitService } from './outfit.service';
export { marketplaceService, draftListingFromItem } from './marketplace.service';
export { requestService, RequestError } from './request.service';
export { transactionService } from './transaction.service';
export { sustainabilityService, methodologyReferences } from './sustainability.service';
export { notificationService } from './notification.service';
export { userService } from './user.service';
export { demoDbMeta, resetDb, exportDb } from './demo/db';
export { readSession } from './session';
export type { ListingFormPayload } from './listing-types';
export type { NewClothingItem } from './wardrobe.service';
export type { AnalyzeInput } from './clothing-analysis.service';
export type { MethodologyReference } from './sustainability.service';
