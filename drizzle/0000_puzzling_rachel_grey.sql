CREATE TABLE `AuditEvent` (
	`event_id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`request_key` text NOT NULL,
	`action` text NOT NULL,
	`actor_id` text NOT NULL,
	`created_at` text NOT NULL,
	`expected_revision` integer NOT NULL,
	`detail` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `AuditEvent_request_key_unique` ON `AuditEvent` (`request_key`);--> statement-breakpoint
CREATE TABLE `CreditAccount` (
	`credit_id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`session_id` integer NOT NULL,
	`member_id` integer NOT NULL,
	`credit_amount` integer NOT NULL,
	`created_at` text NOT NULL,
	`memo` text,
	FOREIGN KEY (`session_id`) REFERENCES `PlaySession`(`session_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`member_id`) REFERENCES `Member`(`member_id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "credit_positive" CHECK("CreditAccount"."credit_amount">0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `CreditAccount_session_id_unique` ON `CreditAccount` (`session_id`);--> statement-breakpoint
CREATE INDEX `credit_member` ON `CreditAccount` (`member_id`);--> statement-breakpoint
CREATE TABLE `OrderItem` (
	`order_item_id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`order_id` integer NOT NULL,
	`product_id` integer NOT NULL,
	`product_name_snapshot` text NOT NULL,
	`quantity` integer NOT NULL,
	`unit_price` integer NOT NULL,
	FOREIGN KEY (`order_id`) REFERENCES `ProductOrder`(`order_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`product_id`) REFERENCES `Product`(`product_id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "quantity_positive" CHECK("OrderItem"."quantity">0),
	CONSTRAINT "unit_price_nonnegative" CHECK("OrderItem"."unit_price">=0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `one_product_per_order` ON `OrderItem` (`order_id`,`product_id`);--> statement-breakpoint
CREATE TABLE `Member` (
	`member_id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`member_name` text NOT NULL,
	`phone` text NOT NULL,
	`joined_at` text NOT NULL,
	`member_status` text DEFAULT '정상' NOT NULL,
	CONSTRAINT "member_status_value" CHECK("Member"."member_status" IN ('정상','휴면','탈퇴'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `Member_phone_unique` ON `Member` (`phone`);--> statement-breakpoint
CREATE TABLE `ProductOrder` (
	`order_id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`session_id` integer NOT NULL,
	`ordered_at` text NOT NULL,
	`order_status` text DEFAULT '접수' NOT NULL,
	`request_key` text NOT NULL,
	FOREIGN KEY (`session_id`) REFERENCES `PlaySession`(`session_id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "order_status_value" CHECK("ProductOrder"."order_status" IN ('접수','완료','취소'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ProductOrder_request_key_unique` ON `ProductOrder` (`request_key`);--> statement-breakpoint
CREATE INDEX `order_session` ON `ProductOrder` (`session_id`);--> statement-breakpoint
CREATE TABLE `Payment` (
	`payment_id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`session_id` integer NOT NULL,
	`amount` integer NOT NULL,
	`method` text NOT NULL,
	`paid_at` text NOT NULL,
	FOREIGN KEY (`session_id`) REFERENCES `PlaySession`(`session_id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "payment_nonnegative" CHECK("Payment"."amount">=0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `Payment_session_id_unique` ON `Payment` (`session_id`);--> statement-breakpoint
CREATE TABLE `Product` (
	`product_id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`product_name` text NOT NULL,
	`category` text NOT NULL,
	`current_price` integer NOT NULL,
	`is_available` integer DEFAULT 1 NOT NULL,
	CONSTRAINT "product_price" CHECK("Product"."current_price">=0)
);
--> statement-breakpoint
CREATE TABLE `CreditRepayment` (
	`repayment_id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`credit_id` integer NOT NULL,
	`repayment_amount` integer NOT NULL,
	`repaid_at` text NOT NULL,
	`payment_method` text NOT NULL,
	`memo` text,
	FOREIGN KEY (`credit_id`) REFERENCES `CreditAccount`(`credit_id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "repayment_positive" CHECK("CreditRepayment"."repayment_amount">0)
);
--> statement-breakpoint
CREATE INDEX `repayment_credit` ON `CreditRepayment` (`credit_id`);--> statement-breakpoint
CREATE TABLE `PlaySession` (
	`session_id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`table_id` integer NOT NULL,
	`member_id` integer,
	`started_at` text NOT NULL,
	`ended_at` text,
	`applied_rate_per_10min` integer NOT NULL,
	`applied_rounding` text NOT NULL,
	`applied_minimum_fee` integer NOT NULL,
	`usage_fee` integer,
	`settle_status` text DEFAULT '미정산' NOT NULL,
	`settle_method` text,
	FOREIGN KEY (`table_id`) REFERENCES `BilliardTable`(`table_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`member_id`) REFERENCES `Member`(`member_id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "session_settle_status" CHECK("PlaySession"."settle_status" IN ('미정산','즉시결제','외상')),
	CONSTRAINT "session_fee" CHECK("PlaySession"."usage_fee" IS NULL OR "PlaySession"."usage_fee">=0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `one_open_session_per_table` ON `PlaySession` (`table_id`) WHERE "PlaySession"."ended_at" IS NULL;--> statement-breakpoint
CREATE INDEX `session_started` ON `PlaySession` (`started_at`);--> statement-breakpoint
CREATE TABLE `ShopSettings` (
	`id` integer PRIMARY KEY NOT NULL,
	`shop_name` text NOT NULL,
	`rounding` text NOT NULL,
	`minimum_fee` integer DEFAULT 0 NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`created_at` text NOT NULL,
	CONSTRAINT "single_shop" CHECK("ShopSettings"."id"=1),
	CONSTRAINT "rounding_value" CHECK("ShopSettings"."rounding" IN ('floor10','ceil10','minute')),
	CONSTRAINT "minimum_nonnegative" CHECK("ShopSettings"."minimum_fee">=0)
);
--> statement-breakpoint
CREATE TABLE `BilliardTable` (
	`table_id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`table_no` integer NOT NULL,
	`table_type` text NOT NULL,
	`rate_per_10min` integer NOT NULL,
	`is_enabled` integer DEFAULT 1 NOT NULL,
	CONSTRAINT "table_rate" CHECK("BilliardTable"."rate_per_10min">=0),
	CONSTRAINT "table_kind" CHECK("BilliardTable"."table_type" IN ('국제식 대대','일반 4구'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `BilliardTable_table_no_unique` ON `BilliardTable` (`table_no`);
--> statement-breakpoint
CREATE TRIGGER assert_store_revision BEFORE INSERT ON AuditEvent
BEGIN
 SELECT CASE WHEN NEW.expected_revision != COALESCE((SELECT revision FROM ShopSettings WHERE id=1),-1) THEN RAISE(ABORT,'stale_revision') END;
END;
--> statement-breakpoint
CREATE TRIGGER advance_store_revision AFTER INSERT ON AuditEvent
BEGIN
 UPDATE ShopSettings SET revision=revision+1 WHERE id=1;
END;
--> statement-breakpoint
CREATE TRIGGER protect_credit_balance BEFORE INSERT ON CreditRepayment
BEGIN
 SELECT CASE WHEN NEW.repayment_amount > (SELECT credit_amount FROM CreditAccount WHERE credit_id=NEW.credit_id) - COALESCE((SELECT SUM(repayment_amount) FROM CreditRepayment WHERE credit_id=NEW.credit_id),0) THEN RAISE(ABORT,'repayment_exceeds_balance') END;
END;
--> statement-breakpoint
CREATE TRIGGER freeze_closed_session BEFORE UPDATE ON PlaySession WHEN OLD.ended_at IS NOT NULL
BEGIN
 SELECT RAISE(ABORT,'closed_session_is_immutable');
END;
