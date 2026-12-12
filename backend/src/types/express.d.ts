import type { User } from '@prisma/client';

declare global {
  namespace Express {
    interface Request {
      /** Populated by `attachUser`. Never trust a client-supplied user id. */
      user?: Pick<User, 'id' | 'name' | 'email'>;
      /** Session row id, so logout can revoke exactly this session. */
      sessionId?: string;
      /** Populated by the multer upload middleware. */
      file?: {
        fieldname: string;
        originalname: string;
        mimetype: string;
        size: number;
        buffer: Buffer;
      };
    }
  }
}

export {};
