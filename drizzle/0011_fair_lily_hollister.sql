CREATE TABLE `activity_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int,
	`userName` varchar(255),
	`action` varchar(100) NOT NULL,
	`description` text NOT NULL,
	`entityType` varchar(50),
	`entityId` int,
	`metadata` text,
	`ipAddress` varchar(45),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `activity_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `campaigns` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(255) NOT NULL,
	`campaignType` enum('saisonwechsel','erinnerung','angebot','individuell') NOT NULL,
	`messageContent` text NOT NULL,
	`channel` enum('sms','whatsapp','beide') NOT NULL,
	`targetAudience` enum('alle_einlagerung','sommer_einlagerung','winter_einlagerung','alle_kunden') NOT NULL,
	`status` enum('entwurf','geplant','wird_gesendet','abgeschlossen','abgebrochen') NOT NULL DEFAULT 'entwurf',
	`scheduledAt` timestamp,
	`sentAt` timestamp,
	`recipientCount` int NOT NULL DEFAULT 0,
	`successCount` int NOT NULL DEFAULT 0,
	`failCount` int NOT NULL DEFAULT 0,
	`createdBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `campaigns_id` PRIMARY KEY(`id`)
);
