CREATE TABLE `dunning_records` (
	`id` int AUTO_INCREMENT NOT NULL,
	`invoiceId` int NOT NULL,
	`customerId` int NOT NULL,
	`level` int NOT NULL,
	`fee` int NOT NULL DEFAULT 0,
	`dueDate` timestamp NOT NULL,
	`status` enum('erstellt','versendet','bezahlt','eskaliert') NOT NULL DEFAULT 'erstellt',
	`sentVia` enum('email','post','hand'),
	`sentAt` timestamp,
	`notes` text,
	`createdBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `dunning_records_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `payment_records` (
	`id` int AUTO_INCREMENT NOT NULL,
	`invoiceId` int NOT NULL,
	`customerId` int NOT NULL,
	`amount` int NOT NULL,
	`paymentDate` timestamp NOT NULL DEFAULT (now()),
	`paymentMethod` enum('ueberweisung','bar','karte','twint','lsv','sonstige') NOT NULL DEFAULT 'ueberweisung',
	`bankReference` varchar(200) NOT NULL DEFAULT '',
	`notes` text,
	`recordedBy` int NOT NULL,
	`source` enum('manual','csv_import','pos') NOT NULL DEFAULT 'manual',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `payment_records_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `pos_transactions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`invoiceId` int,
	`customerId` int,
	`transactionType` enum('zahlung','rueckerstattung','storno') NOT NULL DEFAULT 'zahlung',
	`paymentMethod` enum('bar','karte','twint','ueberweisung','gemischt') NOT NULL DEFAULT 'bar',
	`amount` int NOT NULL,
	`cashGiven` int NOT NULL DEFAULT 0,
	`changeReturned` int NOT NULL DEFAULT 0,
	`terminalId` varchar(100) NOT NULL DEFAULT '',
	`externalRef` varchar(200) NOT NULL DEFAULT '',
	`description` varchar(500) NOT NULL DEFAULT '',
	`status` enum('abgeschlossen','storniert','ausstehend') NOT NULL DEFAULT 'abgeschlossen',
	`cashierId` int NOT NULL,
	`transactionDate` timestamp NOT NULL DEFAULT (now()),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `pos_transactions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `vat_periods` (
	`id` int AUTO_INCREMENT NOT NULL,
	`periodType` enum('quartal','halbjahr','jahr') NOT NULL DEFAULT 'quartal',
	`year` int NOT NULL,
	`periodNumber` int NOT NULL,
	`startDate` timestamp NOT NULL,
	`endDate` timestamp NOT NULL,
	`revenue` int NOT NULL DEFAULT 0,
	`vatCollected` int NOT NULL DEFAULT 0,
	`inputVat` int NOT NULL DEFAULT 0,
	`netVat` int NOT NULL DEFAULT 0,
	`status` enum('offen','berechnet','eingereicht','abgeschlossen') NOT NULL DEFAULT 'offen',
	`submittedAt` timestamp,
	`notes` text,
	`createdBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `vat_periods_id` PRIMARY KEY(`id`)
);
