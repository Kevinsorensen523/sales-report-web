-- CreateTable
CREATE TABLE "Product" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "marketplaceName" TEXT NOT NULL,
    "accurateCode" TEXT NOT NULL,
    "accurateName" TEXT NOT NULL,
    "modalPrice" REAL NOT NULL DEFAULT 0,
    "minPrice" REAL NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Store" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "marketplace" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "ShippingPartner" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "mpName" TEXT NOT NULL,
    "normalizedName" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "Inventory" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "accurateCode" TEXT NOT NULL,
    "productName" TEXT NOT NULL,
    "openingQty" REAL NOT NULL DEFAULT 0,
    "openingValue" REAL NOT NULL DEFAULT 0,
    "stockInQty" REAL NOT NULL DEFAULT 0,
    "stockInValue" REAL NOT NULL DEFAULT 0,
    "soldQty" REAL NOT NULL DEFAULT 0,
    "hppPerUnit" REAL NOT NULL DEFAULT 0,
    "minSellPrice" REAL NOT NULL DEFAULT 0,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Transaction" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "date" DATETIME,
    "marketplace" TEXT NOT NULL,
    "store" TEXT NOT NULL,
    "transactionNo" TEXT NOT NULL,
    "paymentDate" TEXT,
    "status" TEXT,
    "itemName" TEXT NOT NULL,
    "variantName" TEXT,
    "qty" REAL NOT NULL DEFAULT 1,
    "price" REAL NOT NULL DEFAULT 0,
    "totalPrice" REAL NOT NULL DEFAULT 0,
    "voucher" REAL NOT NULL DEFAULT 0,
    "subsidi" REAL NOT NULL DEFAULT 0,
    "totalSubsidi" REAL NOT NULL DEFAULT 0,
    "shippingMethod" TEXT,
    "shippingCost" REAL NOT NULL DEFAULT 0,
    "warehouse" TEXT,
    "totalSales" REAL NOT NULL DEFAULT 0,
    "totalSalesNet" REAL NOT NULL DEFAULT 0,
    "accurateCode" TEXT,
    "accurateName" TEXT,
    "hpp" REAL NOT NULL DEFAULT 0,
    "hppTotal" REAL NOT NULL DEFAULT 0,
    "grossProfit" REAL NOT NULL DEFAULT 0,
    "gpPercent" REAL NOT NULL DEFAULT 0,
    "minPrice" REAL NOT NULL DEFAULT 0,
    "packageFee" REAL NOT NULL DEFAULT 0,
    "tiktokFeeAmount" REAL NOT NULL DEFAULT 0,
    "tiktokShipping" REAL NOT NULL DEFAULT 0,
    "isPackage" INTEGER NOT NULL DEFAULT 0,
    "isValidGp" INTEGER NOT NULL DEFAULT 1,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "UploadLog" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "filename" TEXT NOT NULL,
    "marketplace" TEXT NOT NULL,
    "rowsTotal" INTEGER NOT NULL,
    "rowsSuccess" INTEGER NOT NULL,
    "rowsError" INTEGER NOT NULL,
    "errorLog" TEXT,
    "uploadedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE UNIQUE INDEX "Product_marketplaceName_key" ON "Product"("marketplaceName");

-- CreateIndex
CREATE INDEX "Product_accurateCode_idx" ON "Product"("accurateCode");

-- CreateIndex
CREATE UNIQUE INDEX "Store_name_marketplace_key" ON "Store"("name", "marketplace");

-- CreateIndex
CREATE UNIQUE INDEX "ShippingPartner_mpName_key" ON "ShippingPartner"("mpName");

-- CreateIndex
CREATE UNIQUE INDEX "Inventory_accurateCode_key" ON "Inventory"("accurateCode");

-- CreateIndex
CREATE UNIQUE INDEX "Transaction_transactionNo_key" ON "Transaction"("transactionNo");

-- CreateIndex
CREATE INDEX "Transaction_date_idx" ON "Transaction"("date");

-- CreateIndex
CREATE INDEX "Transaction_marketplace_idx" ON "Transaction"("marketplace");

-- CreateIndex
CREATE INDEX "Transaction_store_idx" ON "Transaction"("store");

-- CreateIndex
CREATE INDEX "Transaction_accurateCode_idx" ON "Transaction"("accurateCode");
