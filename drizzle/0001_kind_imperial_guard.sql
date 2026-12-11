CREATE TABLE `bookings` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`reference` text NOT NULL,
	`experience_slug` text NOT NULL,
	`date` text NOT NULL,
	`time` text NOT NULL,
	`duration_id` text,
	`package_id` text,
	`extras` text NOT NULL,
	`guests` integer NOT NULL,
	`contact_name` text NOT NULL,
	`contact_method` text NOT NULL,
	`contact_value` text NOT NULL,
	`notes` text,
	`price_summary` text NOT NULL,
	`status` text DEFAULT 'new' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `bookings_reference_unique` ON `bookings` (`reference`);