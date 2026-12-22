CREATE TABLE "PaymentMethod" (
  "id" TEXT PRIMARY KEY,
  "country" "Country" NOT NULL,
  "label" TEXT NOT NULL CHECK (char_length("label") BETWEEN 2 AND 60),
  "last4" TEXT NOT NULL CHECK ("last4" ~ '^[0-9]{4}$'),
  "active" BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE "Payment" (
  "orderId" TEXT PRIMARY KEY,
  "methodId" TEXT NOT NULL,
  "label" TEXT NOT NULL,
  "last4" TEXT NOT NULL,
  "amount" INTEGER NOT NULL CHECK ("amount" > 0),
  "currency" TEXT NOT NULL CHECK ("currency" IN ('INR', 'USD')),
  "paidAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "refundedAt" TIMESTAMP(3),
  CONSTRAINT "Payment_orderId_fkey" FOREIGN KEY ("orderId")
    REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "Payment_methodId_fkey" FOREIGN KEY ("methodId")
    REFERENCES "PaymentMethod"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "PaymentMethod_country_active_idx" ON "PaymentMethod"("country", "active");
