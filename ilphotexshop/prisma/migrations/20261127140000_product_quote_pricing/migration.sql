ALTER TABLE "Product"
ADD COLUMN "minimumPrice" INTEGER,
ADD COLUMN "maximumPrice" INTEGER;

ALTER TABLE "Product"
ADD CONSTRAINT "Product_quote_price_range_check"
CHECK (
  ("minimumPrice" IS NULL AND "maximumPrice" IS NULL)
  OR (
    "minimumPrice" IS NOT NULL
    AND "maximumPrice" IS NOT NULL
    AND "minimumPrice" > 0
    AND "minimumPrice" <= 1000000000
    AND "maximumPrice" >= "minimumPrice"
    AND "maximumPrice" <= 1000000000
    AND "price" = "minimumPrice"
    AND "previousPrice" IS NULL
  )
);
