-- Google sign-in.
--
-- Accounts created through Google have no password, so `passwordHash` becomes
-- nullable. `googleId` stores Google's stable `sub` claim and is unique so one
-- Google account can only ever map to one ReWear user.

ALTER TABLE "User" ALTER COLUMN "passwordHash" DROP NOT NULL;

ALTER TABLE "User" ADD COLUMN "googleId" TEXT;

CREATE UNIQUE INDEX "User_googleId_key" ON "User"("googleId");
