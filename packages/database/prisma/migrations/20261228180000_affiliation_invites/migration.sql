-- CreateTable
CREATE TABLE "AffiliationInvite" (
    "organisationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "declinedAt" TIMESTAMP(3),

    CONSTRAINT "AffiliationInvite_pkey" PRIMARY KEY ("organisationId","userId")
);

-- CreateIndex
CREATE INDEX "AffiliationInvite_userId_idx" ON "AffiliationInvite"("userId");

-- AddForeignKey
ALTER TABLE "AffiliationInvite" ADD CONSTRAINT "AffiliationInvite_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AffiliationInvite" ADD CONSTRAINT "AffiliationInvite_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
