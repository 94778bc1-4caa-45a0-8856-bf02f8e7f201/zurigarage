ALTER TABLE `message_templates` ADD `channel` enum('sms','whatsapp','email','alle') DEFAULT 'alle' NOT NULL;--> statement-breakpoint
ALTER TABLE `message_templates` ADD `emailSubject` varchar(500);