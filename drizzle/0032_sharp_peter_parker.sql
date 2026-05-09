CREATE TABLE `absences` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`startDate` varchar(10) NOT NULL,
	`endDate` varchar(10) NOT NULL,
	`absenceType` enum('ferien','krank','frei','weiterbildung','militaer','sonstiges') NOT NULL DEFAULT 'ferien',
	`status` enum('beantragt','genehmigt','abgelehnt') NOT NULL DEFAULT 'beantragt',
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `absences_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `shifts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`date` varchar(10) NOT NULL,
	`shiftType` enum('frueh','spaet','ganztag','frei') NOT NULL DEFAULT 'ganztag',
	`startTime` varchar(5) NOT NULL,
	`endTime` varchar(5) NOT NULL,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `shifts_id` PRIMARY KEY(`id`)
);
