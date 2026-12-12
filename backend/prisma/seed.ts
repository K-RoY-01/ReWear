/**
 * Development seed.
 *
 * Creates an internally consistent dataset so every screen has something real
 * to show: two members with wardrobes, listings of all four types, requests in
 * different states, one completed and one active transaction, the resulting
 * sustainability ledger, and notifications.
 *
 * Idempotent: re-running replaces the seeded rows rather than duplicating them.
 *
 *   npm run seed          # safe to repeat
 *   npm run reset         # migrate reset + seed from scratch
 */
import { PrismaClient, type Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { config } from '../src/config/env';

const prisma = new PrismaClient();

// The React app is served from a different origin, so seeded image paths are
// resolved to absolute URLs against the API's public base URL.
const IMAGE = {
  shirt: '/seed/wardrobe-oxford-shirt.webp',
  jacket: '/seed/wardrobe-denim-jacket.webp',
  trousers: '/seed/wardrobe-black-trousers.webp',
  dress: '/seed/wardrobe-floral-dress.webp',
  knit: '/seed/wardrobe-knit-sweater.webp',
  blazer: '/seed/wardrobe-linen-blazer.webp',
  sneakers: '/seed/wardrobe-white-sneakers.webp',
  tote: '/seed/wardrobe-tote-bag.webp',
  scarf: '/seed/wardrobe-silk-scarf.webp',
  cardigan: '/seed/wardrobe-terracotta-cardigan.webp',
  chambray: '/seed/wardrobe-blue-chambray-shirt.webp',
  cargo: '/seed/wardrobe-olive-cargo-trousers.webp',
  satchel: '/seed/wardrobe-leather-satchel.webp',
  indigo: '/seed/wardrobe-indigo-silk-scarf.webp',
  tanBlazer: '/seed/wardrobe-tan-linen-blazer.webp',
  hero: '/seed/hero-main.webp',
};

const seedImage = (path: string) => `${config.publicBaseUrl}${path}`;

const daysAgo = (days: number, hours = 0) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(9 + hours, 15, 0, 0);
  return date;
};

async function clearSeedData() {
  // Only seeded rows are removed, so a developer's own test data survives.
  const seededUsers = await prisma.user.findMany({
    where: { isSeedAccount: true },
    select: { id: true },
  });
  const ids = seededUsers.map((user) => user.id);

  if (ids.length > 0) {
    // Cascades handle wardrobe, listings, requests, activities and sessions.
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
  }
  await prisma.uploadAsset.deleteMany({ where: { purpose: 'seed' } });
}

async function main() {
  console.log('→ seeding ReWear development data');

  await clearSeedData();

  const [ayeshaHash, rahimHash, mayaHash] = await Promise.all([
    bcrypt.hash(config.seed.userPassword, 12),
    bcrypt.hash(config.seed.partnerPassword, 12),
    bcrypt.hash(config.seed.partnerPassword, 12),
  ]);

  /* ------------------------------- members -------------------------------- */
  const ayesha = await prisma.user.create({
    data: {
      name: 'Ayesha Rahman',
      email: config.seed.userEmail,
      passwordHash: ayeshaHash,
      location: 'Dhaka, Bangladesh',
      bio: 'Third-year CSE student. Trying to wear what I already own.',
      fashionInterests: ['Minimal', 'Smart Casual', 'Traditional'],
      preferredCategories: ['Shirts', 'Trousers', 'Jackets', 'Accessories'],
      preferredStyles: ['Minimal', 'SmartCasual', 'Classic'],
      sustainabilityInterests: ['Repair & mending', 'Swapping clothes', 'Waste reduction'],
      climate: 'Hot and humid',
      onboardingComplete: true,
      isSeedAccount: true,
      createdAt: daysAgo(120),
    },
  });

  const rahim = await prisma.user.create({
    data: {
      name: 'Rahim Chowdhury',
      email: config.seed.partnerEmail,
      passwordHash: rahimHash,
      location: 'Dhaka, Bangladesh',
      bio: 'Denim, sneakers and the occasional repair project.',
      fashionInterests: ['Streetwear', 'Sporty'],
      preferredCategories: ['Jackets', 'Shoes', 'Tops'],
      preferredStyles: ['Streetwear', 'Sporty'],
      sustainabilityInterests: ['Second-hand first'],
      climate: 'Hot and humid',
      onboardingComplete: true,
      isSeedAccount: true,
      createdAt: daysAgo(90),
    },
  });

  const maya = await prisma.user.create({
    data: {
      name: 'Maya Sultana',
      email: 'maya@rewear.app',
      passwordHash: mayaHash,
      location: 'Chattogram, Bangladesh',
      fashionInterests: ['Elegant', 'Traditional'],
      preferredCategories: ['Dresses', 'Accessories'],
      preferredStyles: ['Elegant', 'Traditional'],
      climate: 'Coastal',
      onboardingComplete: true,
      isSeedAccount: true,
      createdAt: daysAgo(60),
    },
  });

  /* ------------------------- upload assets (images) ----------------------- */
  const seedUrls = Object.values(IMAGE);
  await prisma.uploadAsset.createMany({
    data: [ayesha, rahim, maya].flatMap((user) =>
      seedUrls.map((url) => ({
        userId: user.id,
        url,
        publicId: url.replace('/seed/', 'seed/'),
        provider: 'seed',
        purpose: 'seed',
        bytes: 120_000,
        mimeType: 'image/jpeg',
      })),
    ),
  });

  /* ------------------------------ wardrobe -------------------------------- */
  type Item = Omit<Prisma.ClothingItemCreateManyInput, 'userId'>;

  const ayeshaItems: Item[] = [
    { name: 'White Oxford Shirt', category: 'Shirts', color: 'White', colorFamily: 'White', pattern: 'Solid', style: ['Classic'], material: 'Possibly cotton', condition: 'GOOD', brand: 'Uniqlo', size: 'M', imageUrl: seedImage(IMAGE.shirt), createdAt: daysAgo(110) },
    { name: 'Blue Denim Jacket', category: 'Jackets', color: 'Blue', colorFamily: 'Blue', pattern: 'Denim', style: ['Streetwear'], material: 'Possibly cotton denim', condition: 'EXCELLENT', brand: 'Levi’s', size: 'M', imageUrl: seedImage(IMAGE.jacket), createdAt: daysAgo(108) },
    { name: 'Black Straight Trousers', category: 'Trousers', color: 'Black', colorFamily: 'Black', pattern: 'Solid', style: ['Minimal'], material: 'Looks like a poly-viscose blend', condition: 'GOOD', size: '30', imageUrl: seedImage(IMAGE.trousers), createdAt: daysAgo(104) },
    { name: 'Floral Midi Dress', category: 'Dresses', color: 'Multicolour', colorFamily: 'Multicolour', pattern: 'Floral', style: ['Boho'], material: 'Possibly viscose', condition: 'EXCELLENT', size: 'S', imageUrl: seedImage(IMAGE.dress), createdAt: daysAgo(96) },
    { name: 'Grey Knit Sweater', category: 'Tops', color: 'Grey', colorFamily: 'Grey', pattern: 'Textured', style: ['Minimal'], material: 'Possibly a wool or acrylic knit', condition: 'FAIR', size: 'M', imageUrl: seedImage(IMAGE.knit), notes: 'Small pull on the left cuff.', createdAt: daysAgo(92) },
    { name: 'Linen Blazer', category: 'Jackets', color: 'Neutral', colorFamily: 'Neutral', pattern: 'Solid', style: ['SmartCasual'], material: 'Possibly linen', condition: 'GOOD', size: 'M', imageUrl: seedImage(IMAGE.blazer), createdAt: daysAgo(88) },
    { name: 'White Sneakers', category: 'Shoes', color: 'White', colorFamily: 'White', pattern: 'Solid', style: ['Sporty'], material: 'Looks like leather or a leather alternative', condition: 'FAIR', size: '39', imageUrl: seedImage(IMAGE.sneakers), createdAt: daysAgo(80) },
    { name: 'Canvas Tote Bag', category: 'Bags', color: 'Neutral', colorFamily: 'Neutral', pattern: 'Solid', style: ['Minimal'], material: 'Possibly cotton canvas', condition: 'GOOD', imageUrl: seedImage(IMAGE.tote), createdAt: daysAgo(70) },
    { name: 'Silk Scarf', category: 'Accessories', color: 'Pink', colorFamily: 'Pink', pattern: 'Print', style: ['Elegant'], material: 'Possibly silk or a silk-blend', condition: 'EXCELLENT', imageUrl: seedImage(IMAGE.scarf), createdAt: daysAgo(64) },
    { name: 'Terracotta Cardigan', category: 'Tops', color: 'Red', colorFamily: 'Red', pattern: 'Textured', style: ['Classic'], material: 'Possibly a wool or acrylic knit', condition: 'GOOD', size: 'M', imageUrl: seedImage(IMAGE.cardigan), createdAt: daysAgo(58) },
  ];

  const rahimItems: Item[] = [
    { name: 'Chambray Shirt', category: 'Shirts', color: 'Blue', colorFamily: 'Blue', pattern: 'Solid', style: ['Classic'], material: 'Possibly cotton', condition: 'GOOD', size: 'L', imageUrl: seedImage(IMAGE.chambray), createdAt: daysAgo(85) },
    { name: 'Olive Cargo Trousers', category: 'Trousers', color: 'Green', colorFamily: 'Green', pattern: 'Solid', style: ['Streetwear'], material: 'Possibly cotton twill', condition: 'GOOD', size: '32', imageUrl: seedImage(IMAGE.cargo), createdAt: daysAgo(83) },
    { name: 'Leather Satchel', category: 'Bags', color: 'Brown', colorFamily: 'Brown', pattern: 'Textured', style: ['Classic'], material: 'Looks like leather or a leather alternative', condition: 'EXCELLENT', imageUrl: seedImage(IMAGE.satchel), createdAt: daysAgo(75) },
    { name: 'Indigo Silk Scarf', category: 'Accessories', color: 'Blue', colorFamily: 'Blue', pattern: 'Print', style: ['Elegant'], material: 'Possibly silk or a silk-blend', condition: 'EXCELLENT', imageUrl: seedImage(IMAGE.indigo), createdAt: daysAgo(72) },
    { name: 'Tan Linen Blazer', category: 'Jackets', color: 'Brown', colorFamily: 'Brown', pattern: 'Solid', style: ['SmartCasual'], material: 'Possibly linen', condition: 'GOOD', size: 'L', imageUrl: seedImage(IMAGE.tanBlazer), createdAt: daysAgo(66) },
  ];

  const created = await prisma.clothingItem.createManyAndReturn({
    data: [
      ...ayeshaItems.map((item) => ({ ...item, userId: ayesha.id, isSeed: true })),
      ...rahimItems.map((item) => ({ ...item, userId: rahim.id, isSeed: true })),
    ],
  });

  const byName = (name: string) => created.find((item) => item.name === name)!;

  // Wear history drives the "worn N×" labels and the reuse activity ledger.
  const wearPlan: { name: string; days: number[] }[] = [
    { name: 'White Oxford Shirt', days: [96, 84, 71, 52, 33, 12] },
    { name: 'Blue Denim Jacket', days: [90, 60, 28] },
    { name: 'Black Straight Trousers', days: [88, 70, 44, 20, 6] },
    { name: 'Floral Midi Dress', days: [62, 25] },
    { name: 'Grey Knit Sweater', days: [55] },
    { name: 'White Sneakers', days: [80, 40, 15] },
    { name: 'Canvas Tote Bag', days: [50, 18] },
    { name: 'Chambray Shirt', days: [70, 30] },
  ];

  for (const plan of wearPlan) {
    const item = byName(plan.name);
    await prisma.wearEvent.createMany({
      data: plan.days.map((day) => ({
        userId: item.userId,
        clothingItemId: item.id,
        wornAt: daysAgo(day, 2),
      })),
    });
  }

  // One recorded analysis, so the wardrobe item page shows real history.
  const knit = byName('Grey Knit Sweater');
  await prisma.clothingAnalysis.create({
    data: {
      clothingItemId: knit.id,
      userId: knit.userId,
      detectedCategory: 'Tops',
      detectedColor: 'Grey',
      detectedColorFamily: 'Grey',
      detectedPattern: 'Textured',
      detectedStyle: 'Minimal',
      possibleMaterial: 'Possibly a wool or acrylic knit',
      apparentCondition: 'FAIR',
      visibleIssues: [
        {
          label: 'Possible pilling on the cuff',
          severity: 'minor',
          detail: 'The seed data records light pilling; confirm by inspecting the garment.',
          confidence: 0.5,
        },
      ],
      recommendedAction: 'REPAIR',
      recommendationReason:
        'The item is still wearable; a small repair would keep it in use longer than replacing it.',
      confidence: { category: 0.8, color: 0.9, pattern: 0.6, style: 0.5, material: 0.3, condition: 0.6 },
      alternativeActions: ['REUSE', 'DONATE'],
      source: 'DEMO_FALLBACK',
      engineLabel: 'Sample heuristic engine — demo data, not a live AI model',
      userConfirmed: true,
      createdAt: daysAgo(90),
    },
  });
  await prisma.clothingItem.update({
    where: { id: knit.id },
    data: { lifecycleStatus: 'NEEDS_REPAIR' },
  });

  // A repair record for the "needs repair" item.
  await prisma.repairRecord.create({
    data: {
      userId: knit.userId,
      clothingItemId: knit.id,
      description: 'Reinforce the left cuff and de-pill the sleeves.',
      status: 'COMPLETED',
      notes: 'Mended by hand.',
      completedAt: daysAgo(45),
    },
  });

  /* ------------------------------ outfits --------------------------------- */
  const oxford = byName('White Oxford Shirt');
  const trousers = byName('Black Straight Trousers');
  const blazer = byName('Linen Blazer');
  const sneakers = byName('White Sneakers');
  const denim = byName('Blue Denim Jacket');
  const tote = byName('Canvas Tote Bag');
  const dress = byName('Floral Midi Dress');
  const scarf = byName('Silk Scarf');

  const outfitOne = await prisma.savedOutfit.create({
    data: {
      userId: ayesha.id,
      name: 'Smart casual office day',
      occasion: 'Office',
      style: 'SmartCasual',
      description: 'An oxford shirt with straight trousers and the linen blazer, finished with sneakers.',
      recommendationReason:
        'Uses pieces already in the wardrobe and keeps the under-worn blazer in rotation.',
      stylingTips: ['Roll the sleeves once', 'Let the blazer hang open to keep the line relaxed'],
      weather: 'Hot',
      colorPreference: 'Neutral',
      source: 'DEMO_FALLBACK',
      isSeed: true,
      createdAt: daysAgo(40),
      items: {
        create: [
          { clothingItemId: oxford.id },
          { clothingItemId: trousers.id },
          { clothingItemId: blazer.id },
          { clothingItemId: sneakers.id },
        ],
      },
    },
  });

  await prisma.savedOutfit.create({
    data: {
      userId: ayesha.id,
      name: 'Weekend denim layers',
      occasion: 'Casual',
      style: 'Streetwear',
      description: 'Denim jacket over the midi dress with the tote and scarf.',
      recommendationReason: 'Reuses the least-worn dress instead of buying something new.',
      stylingTips: ['Keep the scarf loose', 'Sneakers instead of heels for walking'],
      weather: 'Mild',
      colorPreference: 'NoPreference',
      source: 'DEMO_FALLBACK',
      isSeed: true,
      createdAt: daysAgo(22),
      items: {
        create: [
          { clothingItemId: denim.id },
          { clothingItemId: dress.id },
          { clothingItemId: tote.id },
          { clothingItemId: scarf.id },
        ],
      },
    },
  });

  /* ---------------------------- marketplace ------------------------------- */
  const listingExchange = await prisma.marketplaceListing.create({
    data: {
      ownerId: ayesha.id,
      clothingItemId: dress.id,
      title: 'Floral midi dress — exchange for a linen shirt',
      description:
        'Worn twice to weddings. Fabric is light and the print is still vivid. I would swap for a linen shirt in a neutral colour.',
      category: 'Dresses',
      condition: 'EXCELLENT',
      listingType: 'EXCHANGE',
      location: 'Dhaka',
      imageUrls: [seedImage(IMAGE.dress)],
      exchangePreference: 'Linen shirt, natural dyes, size S–M',
      size: 'S',
      isSeed: true,
      createdAt: daysAgo(30),
      views: 34,
    },
  });

  const listingDonation = await prisma.marketplaceListing.create({
    data: {
      ownerId: ayesha.id,
      clothingItemId: null,
      title: 'Silk scarf — free to a good home',
      description:
        'A printed silk-blend scarf I no longer reach for. Happy to give it to a student who will wear it.',
      category: 'Accessories',
      condition: 'EXCELLENT',
      listingType: 'DONATION',
      location: 'Dhaka',
      imageUrls: [seedImage(IMAGE.scarf)],
      donationNote: 'Pick-up from Dhanmondi, or I can post it within Dhaka.',
      isSeed: true,
      createdAt: daysAgo(18),
      views: 12,
    },
  });

  const listingResale = await prisma.marketplaceListing.create({
    data: {
      ownerId: rahim.id,
      clothingItemId: byName('Leather Satchel').id,
      title: 'Leather satchel — well kept',
      description:
        'Full-grain leather satchel, brass hardware intact, light patina on the flap. Selling because I now carry a backpack.',
      category: 'Bags',
      condition: 'GOOD',
      listingType: 'RESALE',
      price: 3200,
      currency: 'BDT',
      location: 'Dhaka',
      imageUrls: [seedImage(IMAGE.satchel)],
      isSeed: true,
      createdAt: daysAgo(25),
      views: 58,
    },
  });

  await prisma.marketplaceListing.create({
    data: {
      ownerId: rahim.id,
      clothingItemId: null,
      title: 'Denim repair & hemming service',
      description:
        'I mend denim the slow way — patching, darning and re-hemming. Bring a pair with a blown knee or a hem that has gone.',
      category: 'Trousers',
      condition: 'GOOD',
      listingType: 'REPAIR_UPCYCLING',
      location: 'Dhaka',
      imageUrls: [seedImage(IMAGE.jacket)],
      repairServiceType: 'Darning and patching',
      repairTurnaround: '5–7 days',
      repairIncludes: ['Knee patch', 'Hem re-stitch', 'Reinforced seams'],
      isSeed: true,
      createdAt: daysAgo(14),
      views: 21,
    },
  });

  /* ------------------------ requests + transactions ---------------------- */
  // 1. Pending request: Maya wants Ayesha's donated scarf.
  const pendingRequest = await prisma.marketplaceRequest.create({
    data: {
      listingId: listingDonation.id,
      requesterId: maya.id,
      ownerId: ayesha.id,
      requestType: 'DONATION',
      message: 'I would wear this almost every week — happy to collect it.',
      status: 'PENDING',
      isSeed: true,
      createdAt: daysAgo(3),
    },
  });

  // 2. Accepted request → ACTIVE transaction (nothing has been handed over yet).
  const acceptedRequest = await prisma.marketplaceRequest.create({
    data: {
      listingId: listingExchange.id,
      requesterId: maya.id,
      ownerId: ayesha.id,
      requestType: 'EXCHANGE',
      message: 'I have a cream linen shirt in size S that I have only worn twice.',
      status: 'ACCEPTED',
      respondedAt: daysAgo(6),
      isSeed: true,
      createdAt: daysAgo(8),
    },
  });
  await prisma.marketplaceListing.update({
    where: { id: listingExchange.id },
    data: { status: 'PENDING' },
  });
  const activeTransaction = await prisma.circularTransaction.create({
    data: {
      listingId: listingExchange.id,
      requestId: acceptedRequest.id,
      ownerId: ayesha.id,
      participantId: maya.id,
      transactionType: 'EXCHANGE',
      status: 'ACTIVE',
      handoverMethod: 'Meet at campus',
      isSeed: true,
      createdAt: daysAgo(6),
    },
  });

  // 3. A completed donation earlier in the year, with its ledger entry.
  const completedListing = await prisma.marketplaceListing.create({
    data: {
      ownerId: ayesha.id,
      title: 'Winter cardigan — donated',
      description: 'A warm cardigan I passed on through ReWear.',
      category: 'Tops',
      condition: 'GOOD',
      listingType: 'DONATION',
      location: 'Dhaka',
      imageUrls: [seedImage(IMAGE.cardigan)],
      status: 'COMPLETED',
      donationNote: 'Collected by another member.',
      isSeed: true,
      createdAt: daysAgo(52),
    },
  });
  const completedRequest = await prisma.marketplaceRequest.create({
    data: {
      listingId: completedListing.id,
      requesterId: rahim.id,
      ownerId: ayesha.id,
      requestType: 'DONATION',
      status: 'COMPLETED',
      respondedAt: daysAgo(50),
      isSeed: true,
      createdAt: daysAgo(51),
    },
  });
  const completedTransaction = await prisma.circularTransaction.create({
    data: {
      listingId: completedListing.id,
      requestId: completedRequest.id,
      ownerId: ayesha.id,
      participantId: rahim.id,
      transactionType: 'DONATION',
      status: 'COMPLETED',
      completedAt: daysAgo(49),
      isSeed: true,
      createdAt: daysAgo(50),
    },
  });
  await prisma.donationRecord.create({
    data: {
      userId: ayesha.id,
      clothingItemId: byName('Terracotta Cardigan').id,
      listingId: completedListing.id,
      transactionId: completedTransaction.id,
      status: 'COMPLETED',
      completedAt: daysAgo(49),
      notes: 'Collected by Rahim.',
    },
  });

  // 4. A rejected request, to show a terminal state in the UI.
  await prisma.marketplaceRequest.create({
    data: {
      listingId: listingResale.id,
      requesterId: maya.id,
      ownerId: rahim.id,
      requestType: 'RESALE_INTEREST',
      message: 'Would you take 2500?',
      status: 'REJECTED',
      respondedAt: daysAgo(10),
      isSeed: true,
      createdAt: daysAgo(11),
    },
  });

  /* --------------------------- sustainability ---------------------------- */
  const activities: Prisma.SustainabilityActivityCreateManyInput[] = [];

  // Reuse: one entry per logged wear day (matches the ledger rules).
  for (const plan of wearPlan) {
    const item = byName(plan.name);
    for (const day of plan.days) {
      activities.push({
        userId: item.userId,
        activityType: 'CLOTHING_REUSED',
        clothingItemId: item.id,
        description: `Wore ${item.name} again instead of buying something new.`,
        activityDate: daysAgo(day, 2),
        dedupeKey: `seed:wear:${item.id}:${day}`,
        isSeed: true,
      });
    }
  }

  activities.push(
    {
      userId: ayesha.id,
      activityType: 'CLOTHING_REPAIRED',
      clothingItemId: knit.id,
      description: 'Repaired the Grey Knit Sweater cuff instead of replacing it.',
      activityDate: daysAgo(45),
      dedupeKey: 'seed:repair:knit',
      isSeed: true,
    },
    {
      userId: ayesha.id,
      activityType: 'CLOTHING_DONATED',
      transactionId: completedTransaction.id,
      description: 'Donated “Winter cardigan — donated” to another member.',
      activityDate: daysAgo(49),
      dedupeKey: `seed:donation:${completedTransaction.id}`,
      isSeed: true,
    },
    {
      userId: ayesha.id,
      activityType: 'OUTFIT_SAVED',
      description: 'Saved the outfit “Smart casual office day”.',
      activityDate: daysAgo(40),
      dedupeKey: `seed:outfit:${outfitOne.id}`,
      isSeed: true,
    },
    {
      userId: ayesha.id,
      activityType: 'OUTFIT_SAVED',
      description: 'Saved the outfit “Weekend denim layers”.',
      activityDate: daysAgo(22),
      dedupeKey: 'seed:outfit:weekend',
      isSeed: true,
    },
    {
      userId: ayesha.id,
      activityType: 'CLOTHING_ANALYSED',
      clothingItemId: knit.id,
      description: 'Recorded a lifecycle analysis for the Grey Knit Sweater.',
      activityDate: daysAgo(90),
      dedupeKey: 'seed:analysis:knit',
      isSeed: true,
    },
  );

  await prisma.sustainabilityActivity.createMany({ data: activities });

  /* ---------------------------- notifications ---------------------------- */
  await prisma.appNotification.createMany({
    data: [
      {
        userId: ayesha.id,
        type: 'REQUEST_RECEIVED',
        title: 'New request on your listing',
        message: 'Maya Sultana asked for “Silk scarf — free to a good home”.',
        href: '/app/requests',
        relatedEntityId: pendingRequest.id,
        relatedEntityType: 'marketplace-request',
        isSeed: true,
        createdAt: daysAgo(3),
      },
      {
        userId: ayesha.id,
        type: 'REQUEST_STATUS',
        title: 'Exchange agreed',
        message:
          'Your exchange for “Floral midi dress — exchange for a linen shirt” is active. Confirm the handover in Transactions when it happens.',
        href: '/app/transactions',
        relatedEntityId: activeTransaction.id,
        relatedEntityType: 'circular-transaction',
        isSeed: true,
        createdAt: daysAgo(6),
      },
      {
        userId: ayesha.id,
        type: 'SUSTAINABILITY',
        title: 'Donation completed',
        message: '“Winter cardigan — donated” was marked complete and now counts on your dashboard.',
        href: '/app/sustainability',
        isSeed: true,
        isRead: true,
        createdAt: daysAgo(49),
      },
      {
        userId: ayesha.id,
        type: 'SYSTEM',
        title: 'Demo account',
        message:
          'This is a seeded development account. Nothing here involves real payments or deliveries.',
        isSeed: true,
        isRead: true,
        createdAt: daysAgo(120),
      },
      {
        userId: rahim.id,
        type: 'REQUEST_STATUS',
        title: 'Your request was declined',
        message: '“Leather satchel — well kept” — the owner declined your request.',
        href: '/app/requests',
        isSeed: true,
        createdAt: daysAgo(10),
      },
    ],
  });

  console.log(`✓ users: 3 (${ayesha.email}, ${rahim.email}, maya@rewear.app)`);
  console.log(`✓ wardrobe items: ${created.length}`);
  console.log(`✓ saved outfits: 2 · listings: 5 (exchange, donation, resale, repair, completed)`);
  console.log('✓ requests: pending, accepted, completed, rejected');
  console.log('✓ transactions: 1 active, 1 completed');
  console.log(`✓ sustainability activities: ${activities.length}`);
  console.log('✓ notifications: 5');
  console.log(`\nSign in with ${ayesha.email} / ${config.seed.userPassword}`);
}

main()
  .catch((error) => {
    console.error('seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
