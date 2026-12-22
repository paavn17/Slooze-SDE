CREATE TYPE "OrderStatus" AS ENUM ('DRAFT', 'PAID', 'CANCELED');

CREATE TABLE "Order" (
  "id" TEXT PRIMARY KEY,
  "restaurantId" TEXT NOT NULL,
  "creatorId" TEXT NOT NULL,
  "status" "OrderStatus" NOT NULL DEFAULT 'DRAFT',
  "currency" TEXT NOT NULL CHECK ("currency" IN ('INR', 'USD')),
  "total" INTEGER NOT NULL CHECK ("total" >= 0),
  "version" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Order_restaurantId_fkey" FOREIGN KEY ("restaurantId")
    REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "Order_creatorId_fkey" FOREIGN KEY ("creatorId")
    REFERENCES "UserProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "OrderItem" (
  "orderId" TEXT NOT NULL,
  "menuItemId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "unitPrice" INTEGER NOT NULL CHECK ("unitPrice" > 0),
  "quantity" INTEGER NOT NULL CHECK ("quantity" BETWEEN 1 AND 25),
  CONSTRAINT "OrderItem_pkey" PRIMARY KEY ("orderId", "menuItemId"),
  CONSTRAINT "OrderItem_orderId_fkey" FOREIGN KEY ("orderId")
    REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "OrderItem_menuItemId_fkey" FOREIGN KEY ("menuItemId")
    REFERENCES "MenuItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "Order_creatorId_createdAt_idx" ON "Order"("creatorId", "createdAt");
CREATE INDEX "Order_restaurantId_createdAt_idx" ON "Order"("restaurantId", "createdAt");
