ALTER TABLE "ShopSettings" ADD COLUMN base_fee integer NOT NULL DEFAULT 0 CHECK(base_fee>=0);
ALTER TABLE "PlaySession" ADD COLUMN applied_base_fee integer NOT NULL DEFAULT 0 CHECK(applied_base_fee>=0);
