/**
 * Locally bundled fashion imagery. These are imported (not hot-linked) so the
 * UI renders identically offline, inside the sandboxed preview, and in a
 * production build.
 */
import heroMain from './images/hero-main.webp';
import oxfordShirt from './images/wardrobe-oxford-shirt.webp';
import denimJacket from './images/wardrobe-denim-jacket.webp';
import blackTrousers from './images/wardrobe-black-trousers.webp';
import floralDress from './images/wardrobe-floral-dress.webp';
import knitSweater from './images/wardrobe-knit-sweater.webp';
import linenBlazer from './images/wardrobe-linen-blazer.webp';
import whiteSneakers from './images/wardrobe-white-sneakers.webp';
import toteBag from './images/wardrobe-tote-bag.webp';
import silkScarf from './images/wardrobe-silk-scarf.webp';
import terracottaCardigan from './images/wardrobe-terracotta-cardigan.webp';
import chambrayShirt from './images/wardrobe-blue-chambray-shirt.webp';
import tanLinenBlazer from './images/wardrobe-tan-linen-blazer.webp';
import oliveCargo from './images/wardrobe-olive-cargo-trousers.webp';
import indigoScarf from './images/wardrobe-indigo-silk-scarf.webp';
import leatherSatchel from './images/wardrobe-leather-satchel.webp';

export const images = {
  heroMain,
  oxfordShirt,
  denimJacket,
  blackTrousers,
  floralDress,
  knitSweater,
  linenBlazer,
  whiteSneakers,
  toteBag,
  silkScarf,
  terracottaCardigan,
  chambrayShirt,
  tanLinenBlazer,
  oliveCargo,
  indigoScarf,
  leatherSatchel,
} as const;

export type ImageKey = keyof typeof images;

export const categoryArtwork: Record<string, string> = {
  Tops: knitSweater,
  Shirts: oxfordShirt,
  Trousers: blackTrousers,
  Dresses: floralDress,
  Jackets: denimJacket,
  Shoes: whiteSneakers,
  Bags: toteBag,
  Accessories: silkScarf,
  Others: linenBlazer,
};
