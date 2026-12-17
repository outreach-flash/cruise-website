CREATE TABLE `products` (
	`slug` text PRIMARY KEY NOT NULL,
	`experience_slug` text NOT NULL,
	`title` text NOT NULL,
	`trip_type` text NOT NULL,
	`description` text NOT NULL,
	`location` text NOT NULL,
	`duration` text NOT NULL,
	`highlight` text NOT NULL,
	`overview` text NOT NULL,
	`booking_mode` text NOT NULL,
	`price` text NOT NULL,
	`image` text NOT NULL,
	`gallery` text NOT NULL,
	`highlights` text NOT NULL,
	`schedule` text NOT NULL,
	`inclusions` text NOT NULL,
	`exclusions` text NOT NULL,
	`meeting_point` text NOT NULL,
	`policies` text NOT NULL,
	`options` text NOT NULL,
	`blocked_dates` text DEFAULT '[]' NOT NULL,
	`price_rules` text DEFAULT '[]' NOT NULL,
	`placeholder` integer NOT NULL,
	`enabled` integer DEFAULT true NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`booking_opens_on` text,
	`booking_closes_on` text,
	`company` text DEFAULT '' NOT NULL,
	`own` integer DEFAULT false NOT NULL,
	`featured` integer DEFAULT false NOT NULL,
	`deleted_at` text,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `products_experience_idx` ON `products` (`experience_slug`,`sort_order`);--> statement-breakpoint
ALTER TABLE `bookings` ADD `product_slug` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `bookings` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `experiences` ADD `deleted_at` text;--> statement-breakpoint
-- Hand-appended data copy: every experience becomes its own first product (same slug), run by The Waterline.
INSERT INTO `products` (`slug`, `title`, `trip_type`, `description`, `location`, `duration`, `highlight`, `overview`, `booking_mode`, `price`, `image`, `gallery`, `highlights`, `schedule`, `inclusions`, `exclusions`, `meeting_point`, `policies`, `options`, `blocked_dates`, `price_rules`, `placeholder`, `enabled`, `sort_order`, `booking_opens_on`, `booking_closes_on`, `updated_at`, `experience_slug`, `company`, `own`, `featured`)
SELECT `slug`, `title`, `trip_type`, `description`, `location`, `duration`, `highlight`, `overview`, `booking_mode`, `price`, `image`, `gallery`, `highlights`, `schedule`, `inclusions`, `exclusions`, `meeting_point`, `policies`, `options`, `blocked_dates`, `price_rules`, `placeholder`, `enabled`, `sort_order`, `booking_opens_on`, `booking_closes_on`, `updated_at`, `slug`, 'The Waterline', 1, 0 FROM `experiences`;--> statement-breakpoint
UPDATE `bookings` SET `product_slug` = `experience_slug` WHERE `product_slug` = '';
