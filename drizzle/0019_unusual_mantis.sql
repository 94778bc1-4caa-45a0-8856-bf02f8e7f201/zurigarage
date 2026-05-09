ALTER TABLE `sent_messages` MODIFY COLUMN `channel` enum('sms','whatsapp','email') NOT NULL;--> statement-breakpoint
ALTER TABLE `sent_messages` ADD `emailSubject` varchar(500);--> statement-breakpoint
ALTER TABLE `sent_messages` ADD `customerEmail` varchar(320);