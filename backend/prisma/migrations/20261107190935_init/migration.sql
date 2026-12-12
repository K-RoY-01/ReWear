-- CreateEnum
CREATE TYPE "ClothingCategory" AS ENUM ('Tops', 'Shirts', 'Trousers', 'Dresses', 'Jackets', 'Shoes', 'Bags', 'Accessories', 'Others');

-- CreateEnum
CREATE TYPE "Condition" AS ENUM ('NEW_WITH_TAGS', 'EXCELLENT', 'GOOD', 'FAIR', 'WORN');

-- CreateEnum
CREATE TYPE "ColorFamily" AS ENUM ('Neutral', 'White', 'Black', 'Blue', 'Green', 'Brown', 'Red', 'Pink', 'Yellow', 'Purple', 'Grey', 'Multicolour');

-- CreateEnum
CREATE TYPE "Pattern" AS ENUM ('Solid', 'Striped', 'Checked', 'Floral', 'Graphic', 'Textured', 'Print', 'Denim');

-- CreateEnum
CREATE TYPE "StyleTag" AS ENUM ('Minimal', 'Classic', 'Streetwear', 'SmartCasual', 'Traditional', 'Elegant', 'Sporty', 'Boho');

-- CreateEnum
CREATE TYPE "LifeCycleAction" AS ENUM ('REUSE', 'REPAIR', 'DONATE', 'EXCHANGE', 'RESELL', 'UPCYCLE', 'RECYCLE', 'NEEDS_REVIEW');

-- CreateEnum
CREATE TYPE "LifeCycleStatus" AS ENUM ('IN_WARDROBE', 'NEEDS_REPAIR', 'LISTED', 'DONATED', 'EXCHANGED', 'RESOLD', 'RECYCLED');

-- CreateEnum
CREATE TYPE "Occasion" AS ENUM ('Casual', 'Office', 'University', 'Party', 'Formal', 'Travel', 'Exercise', 'Other');

-- CreateEnum
CREATE TYPE "StylePreference" AS ENUM ('Minimal', 'Classic', 'Streetwear', 'SmartCasual', 'Traditional', 'Elegant', 'Sporty');

-- CreateEnum
CREATE TYPE "WeatherPreference" AS ENUM ('Hot', 'Cold', 'Rainy', 'Mild', 'NotSpecified');

-- CreateEnum
CREATE TYPE "ColorPreference" AS ENUM ('Neutral', 'Bright', 'Dark', 'Pastel', 'NoPreference');

-- CreateEnum
CREATE TYPE "ListingType" AS ENUM ('EXCHANGE', 'DONATION', 'RESALE', 'REPAIR_UPCYCLING');

-- CreateEnum
CREATE TYPE "ListingStatus" AS ENUM ('ACTIVE', 'PENDING', 'COMPLETED', 'INACTIVE');

-- CreateEnum
CREATE TYPE "RequestType" AS ENUM ('EXCHANGE', 'DONATION', 'RESALE_INTEREST', 'REPAIR_SERVICE');

-- CreateEnum
CREATE TYPE "RequestStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED', 'COMPLETED');

-- CreateEnum
CREATE TYPE "TransactionStatus" AS ENUM ('ACTIVE', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ActivityType" AS ENUM ('CLOTHING_REUSED', 'CLOTHING_REPAIRED', 'CLOTHING_DONATED', 'EXCHANGE_COMPLETED', 'RESALE_COMPLETED', 'CLOTHING_UPCYCLED', 'CLOTHING_RECYCLED', 'OUTFIT_SAVED', 'CLOTHING_ANALYSED');

-- CreateEnum
CREATE TYPE "ActivityStatus" AS ENUM ('COMPLETED', 'LOGGED');

-- CreateEnum
CREATE TYPE "DonationStatus" AS ENUM ('PENDING', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "RepairStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "AnalysisSource" AS ENUM ('OPENAI', 'DEMO_FALLBACK');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('REQUEST_RECEIVED', 'REQUEST_STATUS', 'LISTING', 'ANALYSIS', 'OUTFIT', 'SUSTAINABILITY', 'SYSTEM');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "avatarUrl" TEXT,
    "avatarPublicId" TEXT,
    "location" TEXT NOT NULL DEFAULT '',
    "bio" TEXT,
    "fashionInterests" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "preferredCategories" "ClothingCategory"[] DEFAULT ARRAY[]::"ClothingCategory"[],
    "preferredStyles" "StylePreference"[] DEFAULT ARRAY[]::"StylePreference"[],
    "sustainabilityInterests" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "climate" TEXT NOT NULL DEFAULT 'Not specified',
    "onboardingComplete" BOOLEAN NOT NULL DEFAULT false,
    "notifyRequests" BOOLEAN NOT NULL DEFAULT true,
    "notifyListings" BOOLEAN NOT NULL DEFAULT true,
    "notifySustainability" BOOLEAN NOT NULL DEFAULT true,
    "notifyProductUpdates" BOOLEAN NOT NULL DEFAULT false,
    "notifyEmailDigest" BOOLEAN NOT NULL DEFAULT false,
    "isSeedAccount" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuthSession" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "userAgent" TEXT,
    "ipAddress" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuthSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PasswordResetToken" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PasswordResetToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClothingItem" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" "ClothingCategory" NOT NULL,
    "color" TEXT NOT NULL,
    "colorFamily" "ColorFamily" NOT NULL,
    "pattern" "Pattern" NOT NULL DEFAULT 'Solid',
    "style" "StyleTag"[] DEFAULT ARRAY[]::"StyleTag"[],
    "material" TEXT,
    "condition" "Condition" NOT NULL,
    "brand" TEXT,
    "size" TEXT,
    "imageUrl" TEXT NOT NULL,
    "imagePublicId" TEXT,
    "notes" TEXT,
    "lifecycleStatus" "LifeCycleStatus" NOT NULL DEFAULT 'IN_WARDROBE',
    "isSeed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClothingItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClothingAnalysis" (
    "id" TEXT NOT NULL,
    "clothingItemId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "detectedCategory" "ClothingCategory" NOT NULL,
    "detectedColor" TEXT NOT NULL,
    "detectedColorFamily" "ColorFamily" NOT NULL,
    "detectedPattern" "Pattern" NOT NULL,
    "detectedStyle" "StyleTag" NOT NULL,
    "possibleMaterial" TEXT NOT NULL,
    "apparentCondition" "Condition" NOT NULL,
    "visibleIssues" JSONB NOT NULL DEFAULT '[]',
    "recommendedAction" "LifeCycleAction" NOT NULL,
    "recommendationReason" TEXT NOT NULL,
    "confidence" JSONB NOT NULL DEFAULT '{}',
    "alternativeActions" "LifeCycleAction"[] DEFAULT ARRAY[]::"LifeCycleAction"[],
    "source" "AnalysisSource" NOT NULL DEFAULT 'DEMO_FALLBACK',
    "engineLabel" TEXT NOT NULL,
    "userConfirmed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClothingAnalysis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WearEvent" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "clothingItemId" TEXT NOT NULL,
    "wornAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WearEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SavedOutfit" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "occasion" "Occasion" NOT NULL,
    "style" "StylePreference" NOT NULL,
    "description" TEXT NOT NULL,
    "recommendationReason" TEXT NOT NULL,
    "stylingTips" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "weather" "WeatherPreference" NOT NULL DEFAULT 'NotSpecified',
    "colorPreference" "ColorPreference" NOT NULL DEFAULT 'NoPreference',
    "source" "AnalysisSource" NOT NULL DEFAULT 'DEMO_FALLBACK',
    "isSeed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SavedOutfit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OutfitItem" (
    "id" TEXT NOT NULL,
    "outfitId" TEXT NOT NULL,
    "clothingItemId" TEXT NOT NULL,

    CONSTRAINT "OutfitItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OutfitRecommendation" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "occasion" "Occasion" NOT NULL,
    "stylePreference" "StylePreference" NOT NULL,
    "weatherPreference" "WeatherPreference" NOT NULL,
    "colorPreference" "ColorPreference" NOT NULL,
    "requestData" JSONB NOT NULL,
    "responseData" JSONB NOT NULL,
    "rejectedItemIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "source" "AnalysisSource" NOT NULL DEFAULT 'DEMO_FALLBACK',
    "model" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OutfitRecommendation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MarketplaceListing" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "clothingItemId" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" "ClothingCategory" NOT NULL,
    "condition" "Condition" NOT NULL,
    "listingType" "ListingType" NOT NULL,
    "price" DECIMAL(10,2),
    "currency" TEXT NOT NULL DEFAULT 'BDT',
    "location" TEXT NOT NULL,
    "imageUrls" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "exchangePreference" TEXT,
    "donationNote" TEXT,
    "repairServiceType" TEXT,
    "repairTurnaround" TEXT,
    "repairIncludes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "size" TEXT,
    "brand" TEXT,
    "status" "ListingStatus" NOT NULL DEFAULT 'ACTIVE',
    "views" INTEGER NOT NULL DEFAULT 0,
    "isSeed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MarketplaceListing_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MarketplaceRequest" (
    "id" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "requesterId" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "requestType" "RequestType" NOT NULL,
    "message" TEXT,
    "offeredItemId" TEXT,
    "offeredItemName" TEXT,
    "status" "RequestStatus" NOT NULL DEFAULT 'PENDING',
    "respondedAt" TIMESTAMP(3),
    "isSeed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MarketplaceRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CircularTransaction" (
    "id" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "requestId" TEXT,
    "ownerId" TEXT NOT NULL,
    "participantId" TEXT NOT NULL,
    "transactionType" "RequestType" NOT NULL,
    "status" "TransactionStatus" NOT NULL DEFAULT 'ACTIVE',
    "handoverMethod" TEXT,
    "completedAt" TIMESTAMP(3),
    "isSeed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CircularTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DonationRecord" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "clothingItemId" TEXT,
    "listingId" TEXT,
    "transactionId" TEXT,
    "status" "DonationStatus" NOT NULL DEFAULT 'PENDING',
    "notes" TEXT,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DonationRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RepairRecord" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "clothingItemId" TEXT,
    "description" TEXT NOT NULL,
    "status" "RepairStatus" NOT NULL DEFAULT 'PENDING',
    "notes" TEXT,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RepairRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SustainabilityActivity" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "activityType" "ActivityType" NOT NULL,
    "clothingItemId" TEXT,
    "transactionId" TEXT,
    "description" TEXT NOT NULL,
    "activityDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "ActivityStatus" NOT NULL DEFAULT 'COMPLETED',
    "dedupeKey" TEXT NOT NULL,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "isSeed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SustainabilityActivity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SustainabilityScoreSnapshot" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "calculationVersion" TEXT NOT NULL DEFAULT '1.0.0',
    "calculatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SustainabilityScoreSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AppNotification" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "NotificationType" NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "relatedEntityId" TEXT,
    "relatedEntityType" TEXT,
    "href" TEXT,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "isSeed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AppNotification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UploadAsset" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "publicId" TEXT,
    "provider" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "bytes" INTEGER NOT NULL DEFAULT 0,
    "mimeType" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UploadAsset_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_createdAt_idx" ON "User"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "AuthSession_tokenHash_key" ON "AuthSession"("tokenHash");

-- CreateIndex
CREATE INDEX "AuthSession_userId_idx" ON "AuthSession"("userId");

-- CreateIndex
CREATE INDEX "AuthSession_expiresAt_idx" ON "AuthSession"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "PasswordResetToken_tokenHash_key" ON "PasswordResetToken"("tokenHash");

-- CreateIndex
CREATE INDEX "PasswordResetToken_userId_idx" ON "PasswordResetToken"("userId");

-- CreateIndex
CREATE INDEX "PasswordResetToken_expiresAt_idx" ON "PasswordResetToken"("expiresAt");

-- CreateIndex
CREATE INDEX "ClothingItem_userId_createdAt_idx" ON "ClothingItem"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "ClothingItem_userId_category_idx" ON "ClothingItem"("userId", "category");

-- CreateIndex
CREATE INDEX "ClothingItem_userId_lifecycleStatus_idx" ON "ClothingItem"("userId", "lifecycleStatus");

-- CreateIndex
CREATE INDEX "ClothingAnalysis_clothingItemId_createdAt_idx" ON "ClothingAnalysis"("clothingItemId", "createdAt");

-- CreateIndex
CREATE INDEX "ClothingAnalysis_userId_idx" ON "ClothingAnalysis"("userId");

-- CreateIndex
CREATE INDEX "WearEvent_clothingItemId_wornAt_idx" ON "WearEvent"("clothingItemId", "wornAt");

-- CreateIndex
CREATE INDEX "WearEvent_userId_wornAt_idx" ON "WearEvent"("userId", "wornAt");

-- CreateIndex
CREATE INDEX "SavedOutfit_userId_createdAt_idx" ON "SavedOutfit"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "OutfitItem_clothingItemId_idx" ON "OutfitItem"("clothingItemId");

-- CreateIndex
CREATE UNIQUE INDEX "OutfitItem_outfitId_clothingItemId_key" ON "OutfitItem"("outfitId", "clothingItemId");

-- CreateIndex
CREATE INDEX "OutfitRecommendation_userId_createdAt_idx" ON "OutfitRecommendation"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "MarketplaceListing_status_createdAt_idx" ON "MarketplaceListing"("status", "createdAt");

-- CreateIndex
CREATE INDEX "MarketplaceListing_ownerId_status_idx" ON "MarketplaceListing"("ownerId", "status");

-- CreateIndex
CREATE INDEX "MarketplaceListing_listingType_status_idx" ON "MarketplaceListing"("listingType", "status");

-- CreateIndex
CREATE INDEX "MarketplaceListing_category_status_idx" ON "MarketplaceListing"("category", "status");

-- CreateIndex
CREATE INDEX "MarketplaceRequest_listingId_status_idx" ON "MarketplaceRequest"("listingId", "status");

-- CreateIndex
CREATE INDEX "MarketplaceRequest_requesterId_status_idx" ON "MarketplaceRequest"("requesterId", "status");

-- CreateIndex
CREATE INDEX "MarketplaceRequest_ownerId_status_idx" ON "MarketplaceRequest"("ownerId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "CircularTransaction_requestId_key" ON "CircularTransaction"("requestId");

-- CreateIndex
CREATE INDEX "CircularTransaction_ownerId_status_idx" ON "CircularTransaction"("ownerId", "status");

-- CreateIndex
CREATE INDEX "CircularTransaction_participantId_status_idx" ON "CircularTransaction"("participantId", "status");

-- CreateIndex
CREATE INDEX "CircularTransaction_listingId_idx" ON "CircularTransaction"("listingId");

-- CreateIndex
CREATE UNIQUE INDEX "DonationRecord_transactionId_key" ON "DonationRecord"("transactionId");

-- CreateIndex
CREATE INDEX "DonationRecord_userId_status_idx" ON "DonationRecord"("userId", "status");

-- CreateIndex
CREATE INDEX "RepairRecord_userId_status_idx" ON "RepairRecord"("userId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "SustainabilityActivity_dedupeKey_key" ON "SustainabilityActivity"("dedupeKey");

-- CreateIndex
CREATE INDEX "SustainabilityActivity_userId_activityDate_idx" ON "SustainabilityActivity"("userId", "activityDate");

-- CreateIndex
CREATE INDEX "SustainabilityActivity_userId_activityType_idx" ON "SustainabilityActivity"("userId", "activityType");

-- CreateIndex
CREATE INDEX "SustainabilityScoreSnapshot_userId_calculatedAt_idx" ON "SustainabilityScoreSnapshot"("userId", "calculatedAt");

-- CreateIndex
CREATE INDEX "AppNotification_userId_isRead_createdAt_idx" ON "AppNotification"("userId", "isRead", "createdAt");

-- CreateIndex
CREATE INDEX "UploadAsset_userId_createdAt_idx" ON "UploadAsset"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "UploadAsset_url_idx" ON "UploadAsset"("url");

-- AddForeignKey
ALTER TABLE "AuthSession" ADD CONSTRAINT "AuthSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClothingItem" ADD CONSTRAINT "ClothingItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClothingAnalysis" ADD CONSTRAINT "ClothingAnalysis_clothingItemId_fkey" FOREIGN KEY ("clothingItemId") REFERENCES "ClothingItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClothingAnalysis" ADD CONSTRAINT "ClothingAnalysis_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WearEvent" ADD CONSTRAINT "WearEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WearEvent" ADD CONSTRAINT "WearEvent_clothingItemId_fkey" FOREIGN KEY ("clothingItemId") REFERENCES "ClothingItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SavedOutfit" ADD CONSTRAINT "SavedOutfit_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OutfitItem" ADD CONSTRAINT "OutfitItem_outfitId_fkey" FOREIGN KEY ("outfitId") REFERENCES "SavedOutfit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OutfitItem" ADD CONSTRAINT "OutfitItem_clothingItemId_fkey" FOREIGN KEY ("clothingItemId") REFERENCES "ClothingItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OutfitRecommendation" ADD CONSTRAINT "OutfitRecommendation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarketplaceListing" ADD CONSTRAINT "MarketplaceListing_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarketplaceListing" ADD CONSTRAINT "MarketplaceListing_clothingItemId_fkey" FOREIGN KEY ("clothingItemId") REFERENCES "ClothingItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarketplaceRequest" ADD CONSTRAINT "MarketplaceRequest_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "MarketplaceListing"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarketplaceRequest" ADD CONSTRAINT "MarketplaceRequest_requesterId_fkey" FOREIGN KEY ("requesterId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarketplaceRequest" ADD CONSTRAINT "MarketplaceRequest_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CircularTransaction" ADD CONSTRAINT "CircularTransaction_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "MarketplaceListing"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CircularTransaction" ADD CONSTRAINT "CircularTransaction_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "MarketplaceRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CircularTransaction" ADD CONSTRAINT "CircularTransaction_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CircularTransaction" ADD CONSTRAINT "CircularTransaction_participantId_fkey" FOREIGN KEY ("participantId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DonationRecord" ADD CONSTRAINT "DonationRecord_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DonationRecord" ADD CONSTRAINT "DonationRecord_clothingItemId_fkey" FOREIGN KEY ("clothingItemId") REFERENCES "ClothingItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DonationRecord" ADD CONSTRAINT "DonationRecord_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "MarketplaceListing"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DonationRecord" ADD CONSTRAINT "DonationRecord_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "CircularTransaction"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RepairRecord" ADD CONSTRAINT "RepairRecord_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RepairRecord" ADD CONSTRAINT "RepairRecord_clothingItemId_fkey" FOREIGN KEY ("clothingItemId") REFERENCES "ClothingItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SustainabilityActivity" ADD CONSTRAINT "SustainabilityActivity_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SustainabilityActivity" ADD CONSTRAINT "SustainabilityActivity_clothingItemId_fkey" FOREIGN KEY ("clothingItemId") REFERENCES "ClothingItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SustainabilityActivity" ADD CONSTRAINT "SustainabilityActivity_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "CircularTransaction"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SustainabilityScoreSnapshot" ADD CONSTRAINT "SustainabilityScoreSnapshot_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AppNotification" ADD CONSTRAINT "AppNotification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
