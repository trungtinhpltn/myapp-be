-- CreateTable
CREATE TABLE "LoyaltySetting" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "earnAmount" INTEGER NOT NULL DEFAULT 10000,
    "earnPoints" INTEGER NOT NULL DEFAULT 10,
    "pointValue" INTEGER NOT NULL DEFAULT 10,
    "minPointsToRedeem" INTEGER NOT NULL DEFAULT 1000,
    "maxRedeemPercent" INTEGER NOT NULL DEFAULT 50,
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "LoyaltySetting_pkey" PRIMARY KEY ("id")
);
