/**
 * Marketplace requests.
 *
 * Permission rules are enforced here (and mirrored in the UI so buttons are
 * hidden rather than failing):
 *  - You cannot request your own listing.
 *  - You cannot respond to a request on a listing you do not own.
 *  - A requester can cancel their own pending request.
 *  - Duplicate open requests on the same listing are rejected.
 */
import { config } from '@/constants/config';
import { apiClient, resolveAssetUrl } from '@/lib/api-client';
import { nowIso, uid } from '@/lib/utils';
import { endpoints } from '@/services/http/endpoints';
import { latency, writeDb } from '@/services/demo/db';
import { currentUserId } from '@/services/session';
import type { MarketplaceListing, MarketplaceRequest, RequestStatus, RequestType } from '@/types';

export class RequestError extends Error {}

const TYPE_MAP: Record<MarketplaceListing['listingType'], RequestType> = {
  Exchange: 'Exchange',
  Donation: 'Donation',
  Sale: 'Resale Interest',
  Repair: 'Repair Service',
};

function notify(ownerId: string, title: string, message: string, href: string) {
  writeDb((db) => {
    db.notifications.unshift({
      id: uid('notif'),
      ownerId,
      type: 'request-status',
      title,
      message,
      createdAt: nowIso(),
      read: false,
      href,
    });
    return true;
  });
}

export const requestService = {
  async listMine(): Promise<{ sent: MarketplaceRequest[]; received: MarketplaceRequest[] }> {
    if (!config.isDemo) {
      return resolveAssetUrl(
        await apiClient.get<{ sent: MarketplaceRequest[]; received: MarketplaceRequest[] }>(
          endpoints.requests.mine,
        ),
      );
    }
    await latency();
    return writeDb((db) => {
      const me = currentUserId();
      return {
        sent: db.requests
          .filter((request) => request.requesterId === me)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        received: db.requests
          .filter((request) => request.ownerId === me)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      };
    });
  },

  /**
   * Requests attached to one listing, from the viewer's point of view.
   *
   * The API groups requests as `{ sent, received }` because that is what the
   * inbox screens need. The listing detail page only cares about "is there an
   * open request between me and this listing?", so the two groups are flattened
   * and filtered here rather than leaking the envelope into the component.
   */
  async listForListing(listingId: string): Promise<MarketplaceRequest[]> {
    if (!config.isDemo) {
      const grouped = await apiClient.get<{
        sent: MarketplaceRequest[];
        received: MarketplaceRequest[];
      }>(endpoints.requests.mine);
      const all = [...(grouped?.sent ?? []), ...(grouped?.received ?? [])];
      return resolveAssetUrl(all.filter((request) => request.listingId === listingId));
    }
    return writeDb((db) =>
      db.requests.filter((request) => request.listingId === listingId && request.ownerId === currentUserId()),
    );
  },

  async create(input: {
    listing: MarketplaceListing;
    message: string;
    offeredItemId?: string;
    offeredItemName?: string;
    /** A buyer's offer on a sale. Empty means the asking price stands. */
    offerPrice?: number;
  }): Promise<MarketplaceRequest> {
    if (!config.isDemo) {
      return resolveAssetUrl(
        await apiClient.post<MarketplaceRequest>(endpoints.requests.create, {
          listingId: input.listing.id,
          message: input.message,
          offeredItemId: input.offeredItemId,
          offerPrice: input.offerPrice,
        }),
      );
    }

    /*
     * An exchange is a swap, so both sides bring a garment. Without this the request could be accepted
     * with nothing offered: the requester got the listing owner's garment, the owner got nothing, and
     * their own item was retired.
     */
    if (input.listing.listingType === 'Exchange' && !input.offeredItemId) {
      throw new RequestError(
        'An exchange has to offer one of your own garments — a swap needs two. Pick the piece you are offering.',
      );
    }

    if (input.offerPrice !== undefined) {
      if (input.listing.listingType !== 'Sale') {
        throw new RequestError('Only sale listings can take a price offer.');
      }
      if (!(input.offerPrice > 0)) {
        throw new RequestError('Enter an offer above zero, or leave it empty to accept the asking price.');
      }
    }

    const me = currentUserId();
    if (input.listing.sellerId === me) {
      throw new RequestError('You cannot request your own listing.');
    }

    await latency();

    return writeDb((db) => {
      const meUser = db.users.find((user) => user.id === me);
      const duplicate = db.requests.find(
        (request) =>
          request.listingId === input.listing.id &&
          request.requesterId === me &&
          (request.status === 'Pending' || request.status === 'Accepted'),
      );
      if (duplicate) {
        throw new RequestError(
          `You already have an open ${duplicate.status.toLowerCase()} request for this listing.`,
        );
      }

      const request: MarketplaceRequest = {
        id: uid('req'),
        listingId: input.listing.id,
        listingTitle: input.listing.title,
        listingImage: input.listing.images[0],
        listingType: input.listing.listingType,
        type: TYPE_MAP[input.listing.listingType],
        requesterId: me,
        requesterName: meUser?.name ?? 'You',
        ownerId: input.listing.sellerId,
        ownerName: input.listing.sellerName,
        message: input.message,
        offeredItemId: input.offeredItemId ?? null,
        offeredItemName: input.offeredItemName ?? null,
        createdAt: nowIso(),
        status: 'Pending',
        offerPrice: input.offerPrice ?? null,
      };
      db.requests.unshift(request);
      db.notifications.unshift({
        id: uid('notif'),
        ownerId: input.listing.sellerId,
        type: 'request-received',
        title: 'New request received',
        message: `${request.requesterName} sent a ${request.type.toLowerCase()} request for “${request.listingTitle}”.`,
        createdAt: nowIso(),
        read: false,
        href: '/app/requests',
      });
      db.notifications.unshift({
        id: uid('notif'),
        ownerId: me,
        type: 'request-status',
        title: 'Request sent',
        message: `Your ${request.type.toLowerCase()} request for “${request.listingTitle}” is pending a response.`,
        createdAt: nowIso(),
        read: false,
        href: '/app/requests',
      });
      return request;
    });
  },

  async respond(id: string, status: Extract<RequestStatus, 'Accepted' | 'Rejected'>): Promise<MarketplaceRequest> {
    if (!config.isDemo) {
      return resolveAssetUrl(
        await apiClient.patch<MarketplaceRequest>(endpoints.requests.status(id), { status }),
      );
    }
    await latency();
    const updated = writeDb((db) => {
      const request = db.requests.find((entry) => entry.id === id);
      if (!request) throw new RequestError('That request no longer exists.');
      if (request.ownerId !== currentUserId()) {
        throw new RequestError('Only the listing owner can respond to this request.');
      }
      if (request.status !== 'Pending') {
        throw new RequestError('This request has already been answered.');
      }
      request.status = status;
      request.respondedAt = nowIso();
      return { ...request };
    });
    notify(
      updated.requesterId,
      `Request ${status.toLowerCase()}`,
      `${updated.ownerName} ${status === 'Accepted' ? 'accepted' : 'declined'} your request for “${updated.listingTitle}”.`,
      '/app/requests',
    );
    return updated;
  },

  async cancel(id: string): Promise<MarketplaceRequest> {
    if (!config.isDemo) {
      return resolveAssetUrl(
        await apiClient.post<MarketplaceRequest>(endpoints.requests.cancel(id), {}),
      );
    }
    await latency();
    return writeDb((db) => {
      const request = db.requests.find((entry) => entry.id === id);
      if (!request) throw new RequestError('That request no longer exists.');
      if (request.requesterId !== currentUserId()) {
        throw new RequestError('You can only cancel your own requests.');
      }
      if (request.status !== 'Pending') {
        throw new RequestError('Only pending requests can be cancelled.');
      }
      request.status = 'Cancelled';
      request.respondedAt = nowIso();
      return { ...request };
    });
  },
};
