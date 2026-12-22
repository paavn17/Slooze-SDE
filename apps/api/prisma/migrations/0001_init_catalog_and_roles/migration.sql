CREATE TYPE "Role" AS ENUM ('ADMIN', 'MANAGER', 'MEMBER');
CREATE TYPE "Country" AS ENUM ('IN', 'US');

CREATE TABLE "UserProfile" (
  "id" TEXT PRIMARY KEY,
  "email" TEXT NOT NULL,
  "authSubject" TEXT,
  "name" TEXT NOT NULL,
  "role" "Role" NOT NULL,
  "country" "Country",
  CONSTRAINT "UserProfile_role_country_check"
    CHECK (("role" = 'ADMIN') = ("country" IS NULL))
);

CREATE TABLE "Restaurant" (
  "id" TEXT PRIMARY KEY,
  "name" TEXT NOT NULL,
  "cuisine" TEXT NOT NULL,
  "city" TEXT NOT NULL,
  "country" "Country" NOT NULL,
  "description" TEXT NOT NULL,
  "image" TEXT NOT NULL
);

CREATE TABLE "MenuItem" (
  "id" TEXT PRIMARY KEY,
  "restaurantId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "price" INTEGER NOT NULL CHECK ("price" BETWEEN 1 AND 1000000),
  "available" BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT "MenuItem_restaurantId_fkey" FOREIGN KEY ("restaurantId")
    REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "UserProfile_email_key" ON "UserProfile"("email");
CREATE UNIQUE INDEX "UserProfile_authSubject_key" ON "UserProfile"("authSubject");
CREATE INDEX "Restaurant_country_name_idx" ON "Restaurant"("country", "name");
CREATE INDEX "MenuItem_restaurantId_idx" ON "MenuItem"("restaurantId");
