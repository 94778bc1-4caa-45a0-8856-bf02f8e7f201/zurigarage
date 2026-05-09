ALTER TABLE `appointments` ADD `licensePlate` varchar(20) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `appointments` ADD `smsConfirmationSent` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `appointments` ADD `whatsappConfirmationSent` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `appointments` ADD `reminderSent` boolean DEFAULT false NOT NULL;