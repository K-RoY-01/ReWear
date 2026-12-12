import { describe, expect, it } from 'vitest';
import {
  loginSchema,
  signUpSchema,
  clothingItemSchema,
  listingSchema,
  requestSchema,
  analysisReviewSchema,
} from '@/lib/validation';

/** Form validation must reject bad input before it ever reaches the API. */
describe('form validation', () => {
  it('accepts a normal login and rejects a malformed one', () => {
    expect(loginSchema.safeParse({ email: 'a@b.co', password: 'rewear123' }).success).toBe(true);
    expect(loginSchema.safeParse({ email: '', password: '' }).success).toBe(false);
    expect(loginSchema.safeParse({ email: 'nope', password: 'rewear123' }).success).toBe(false);
  });

  it('requires a strong enough password and a matching confirmation', () => {
    const base = { name: 'Ayesha Rahman', email: 'ayesha@rewear.app', acceptTerms: true };

    expect(
      signUpSchema.safeParse({ ...base, password: 'rewear123', confirmPassword: 'rewear123' }).success,
    ).toBe(true);

    // Too short.
    expect(
      signUpSchema.safeParse({ ...base, password: 're1', confirmPassword: 're1' }).success,
    ).toBe(false);

    // No digit.
    expect(
      signUpSchema.safeParse({ ...base, password: 'onlyletters', confirmPassword: 'onlyletters' })
        .success,
    ).toBe(false);

    // Mismatch is reported on the confirm field.
    const mismatch = signUpSchema.safeParse({
      ...base,
      password: 'rewear123',
      confirmPassword: 'rewear124',
    });
    expect(mismatch.success).toBe(false);
    if (!mismatch.success) {
      expect(mismatch.error.issues.some((i) => i.path.includes('confirmPassword'))).toBe(true);
    }
  });

  it('requires the fields a clothing item actually needs', () => {
    const valid = {
      name: 'Terracotta cardigan',
      category: 'Tops',
      color: 'Brown',
      colorFamily: 'Brown',
      pattern: 'Solid',
      style: ['Classic'],
      condition: 'Good',
      imageUrl: '/seed/wardrobe-terracotta-cardigan.webp',
    };
    expect(clothingItemSchema.safeParse(valid).success).toBe(true);

    // Missing photo — the analyzer and wardrobe both depend on it.
    expect(clothingItemSchema.safeParse({ ...valid, imageUrl: '' }).success).toBe(false);
    // Name too short.
    expect(clothingItemSchema.safeParse({ ...valid, name: 'X' }).success).toBe(false);
    // No style tags.
    expect(clothingItemSchema.safeParse({ ...valid, style: [] }).success).toBe(false);
    // Unknown category.
    expect(clothingItemSchema.safeParse({ ...valid, category: 'Spacesuits' }).success).toBe(false);
  });

  it('will not register anyone who has not accepted the terms', () => {
    const values = {
      name: 'Ayesha Rahman',
      email: 'ayesha@rewear.app',
      password: 'rewear123',
      confirmPassword: 'rewear123',
    };
    const response = signUpSchema.safeParse({ ...values, acceptTerms: false });
    expect(response.success).toBe(false);
    if (!response.success) {
      expect(response.error.issues.some((i) => i.path.includes('acceptTerms'))).toBe(true);
    }
  });

  it('demands a price for a sale and an exchange preference for a swap', () => {
    const base = {
      title: 'Olive overshirt',
      description: 'Worn a few times, still in good shape and ready for a new home.',
      category: 'Shirts',
      condition: 'Good',
      location: 'Dhaka',
      images: ['/seed/wardrobe-oxford-shirt.webp'],
    };

    expect(
      listingSchema.safeParse({ ...base, listingType: 'Sale', price: 1200 }).success,
    ).toBe(true);
    expect(listingSchema.safeParse({ ...base, listingType: 'Sale' }).success).toBe(false);

    expect(
      listingSchema.safeParse({ ...base, listingType: 'Exchange', exchangePreference: 'Knitwear' })
        .success,
    ).toBe(true);
    expect(listingSchema.safeParse({ ...base, listingType: 'Exchange' }).success).toBe(false);

    // A listing needs at least one photo.
    expect(
      listingSchema.safeParse({
        ...base,
        images: [],
        listingType: 'Donation',
      }).success,
    ).toBe(false);
  });

  it('caps request messages so they stay readable', () => {
    expect(requestSchema.safeParse({ message: 'I would love to swap for this.' }).success).toBe(true);
    expect(requestSchema.safeParse({ message: 'x'.repeat(1000) }).success).toBe(false);
  });
});

/**
 * Regression: the review step used to reject a perfectly good analysis because the material field
 * was capped at 60 characters while the API allows 120. The analyzer writes a descriptive sentence,
 * so real results were failing validation with no visible message — "Save to wardrobe" looked dead.
 */
describe('analysis review schema', () => {
  // The exact values a real analysis produced for an olive jacket.
  const analysed = {
    category: 'Jackets',
    color: 'Olive Green',
    colorFamily: 'Green',
    pattern: 'Textured',
    style: 'Smart Casual',
    material: 'Looks like a textured linen or synthetic blend with crochet trim', // 64 characters
    condition: 'Excellent',
  };

  it('accepts a descriptive material longer than 60 characters', () => {
    expect(analysed.material.length).toBeGreaterThan(60);
    expect(analysisReviewSchema.safeParse(analysed).success).toBe(true);
  });

  it('accepts material up to the API limit of 120 and rejects anything longer', () => {
    expect(analysisReviewSchema.safeParse({ ...analysed, material: 'x'.repeat(120) }).success).toBe(
      true,
    );
    expect(analysisReviewSchema.safeParse({ ...analysed, material: 'x'.repeat(121) }).success).toBe(
      false,
    );
  });

  it('still rejects an empty material and an unknown category', () => {
    expect(analysisReviewSchema.safeParse({ ...analysed, material: ' ' }).success).toBe(false);
    expect(analysisReviewSchema.safeParse({ ...analysed, category: 'Hats' }).success).toBe(false);
  });
});
