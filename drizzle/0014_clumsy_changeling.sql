CREATE TABLE `social_media_posts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`title` varchar(255) NOT NULL,
	`content` text NOT NULL,
	`hashtags` text,
	`imageUrl` text,
	`platforms` enum('instagram','facebook','beide') NOT NULL DEFAULT 'beide',
	`status` enum('entwurf','geplant','veroeffentlicht') NOT NULL DEFAULT 'entwurf',
	`scheduledAt` timestamp,
	`publishedAt` timestamp,
	`campaignId` int,
	`createdBy` int NOT NULL,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `social_media_posts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `campaigns` MODIFY COLUMN `channel` enum('sms','whatsapp','email','beide','alle') NOT NULL;--> statement-breakpoint
ALTER TABLE `campaigns` ADD `emailSubject` varchar(500);