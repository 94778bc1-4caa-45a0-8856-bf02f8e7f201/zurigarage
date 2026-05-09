CREATE TABLE `dunning_settings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`level` int NOT NULL,
	`daysAfterDue` int NOT NULL,
	`fee` int NOT NULL DEFAULT 0,
	`newPaymentDays` int NOT NULL DEFAULT 10,
	`emailSubject` varchar(500) NOT NULL DEFAULT '',
	`emailBody` text,
	`smsText` text,
	`isActive` boolean NOT NULL DEFAULT true,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `dunning_settings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `vacation_balances` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`year` int NOT NULL,
	`entitlement` int NOT NULL DEFAULT 20,
	`carryOver` int NOT NULL DEFAULT 0,
	`additionalDays` int NOT NULL DEFAULT 0,
	`adjustment` int NOT NULL DEFAULT 0,
	`adjustmentNote` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `vacation_balances_id` PRIMARY KEY(`id`)
);
