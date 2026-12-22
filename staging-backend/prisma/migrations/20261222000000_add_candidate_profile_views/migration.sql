-- Profile views for candidates ("recruiters who saw you"). Additive: one new table, nothing existing is changed.
-- Rollback: DROP TABLE "CandidateProfileView";

-- CreateTable
CREATE TABLE "CandidateProfileView" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "viewerUserId" TEXT NOT NULL,
    "viewerRole" TEXT NOT NULL,
    "hospitalId" TEXT,
    "jobId" TEXT,
    "kind" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CandidateProfileView_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CandidateProfileView_candidateId_createdAt_idx" ON "CandidateProfileView"("candidateId", "createdAt");

-- CreateIndex
CREATE INDEX "CandidateProfileView_candidateId_viewerUserId_kind_createdAt_idx" ON "CandidateProfileView"("candidateId", "viewerUserId", "kind", "createdAt");

-- AddForeignKey
ALTER TABLE "CandidateProfileView" ADD CONSTRAINT "CandidateProfileView_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "Candidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;
