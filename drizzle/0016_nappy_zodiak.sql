ALTER TABLE `social_media_posts` MODIFY COLUMN `platforms` enum('instagram','facebook','tiktok','beide','alle') NOT NULL DEFAULT 'beide';--> statement-breakpoint
ALTER TABLE `social_media_posts` ADD `facebookPostId` varchar(255);--> statement-breakpoint
ALTER TABLE `social_media_posts` ADD `instagramMediaId` varchar(255);--> statement-breakpoint
ALTER TABLE `social_media_posts` ADD `tiktokVideoId` varchar(255);--> statement-breakpoint
ALTER TABLE `social_media_posts` ADD `publishResults` text;