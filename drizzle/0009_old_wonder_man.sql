CREATE TABLE `message_templates` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(255) NOT NULL,
	`content` text NOT NULL,
	`category` varchar(100) NOT NULL DEFAULT 'allgemein',
	`isDefault` boolean NOT NULL DEFAULT false,
	`sortOrder` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `message_templates_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sent_messages` (
	`id` int AUTO_INCREMENT NOT NULL,
	`customerPhone` varchar(50) NOT NULL,
	`customerName` varchar(255) NOT NULL,
	`licensePlate` varchar(20) NOT NULL DEFAULT '',
	`channel` enum('sms','whatsapp') NOT NULL,
	`content` text NOT NULL,
	`templateId` int,
	`success` boolean NOT NULL DEFAULT false,
	`errorMessage` text,
	`sentBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `sent_messages_id` PRIMARY KEY(`id`)
);
