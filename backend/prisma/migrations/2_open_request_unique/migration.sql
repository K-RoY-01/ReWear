-- A user may hold at most ONE open (PENDING/ACCEPTED) request per listing.
-- Rejected/cancelled requests must not block a later retry, so a partial
-- unique index is used instead of a table-level constraint.
CREATE UNIQUE INDEX "MarketplaceRequest_open_per_listing_requester"
  ON "MarketplaceRequest" ("listingId", "requesterId")
  WHERE "status" IN ('PENDING', 'ACCEPTED');
