CREATE TABLE `appointments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`customerName` varchar(255) NOT NULL,
	`customerPhone` varchar(50) NOT NULL,
	`customerEmail` varchar(320) NOT NULL,
	`serviceType` enum('reifenmontage','raedermontage') NOT NULL,
	`hasStorage` boolean NOT NULL DEFAULT false,
	`appointmentDate` bigint NOT NULL,
	`timeSlot` varchar(10) NOT NULL,
	`status` enum('confirmed','cancelled','completed') NOT NULL DEFAULT 'confirmed',
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `appointments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `blocked_slots` (
	`id` int AUTO_INCREMENT NOT NULL,
	`blockedDate` bigint NOT NULL,
	`timeSlot` varchar(10),
	`reason` text,
	`blockedBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `blocked_slots_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `business_hours` (
	`id` int AUTO_INCREMENT NOT NULL,
	`dayOfWeek` int NOT NULL,
	`openTime` varchar(10) NOT NULL,
	`closeTime` varchar(10) NOT NULL,
	`slotDuration` int NOT NULL DEFAULT 30,
	`maxPerSlot` int NOT NULL DEFAULT 2,
	`isActive` boolean NOT NULL DEFAULT true,
	CONSTRAINT `business_hours_id` PRIMARY KEY(`id`)
);
