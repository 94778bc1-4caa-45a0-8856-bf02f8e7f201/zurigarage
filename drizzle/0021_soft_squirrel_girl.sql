CREATE TABLE `rela_orders` (
	`id` int AUTO_INCREMENT NOT NULL,
	`licensePlate` varchar(50) NOT NULL,
	`reifenpass` varchar(20) NOT NULL,
	`orderNumber` varchar(50) NOT NULL DEFAULT '',
	`appointmentId` int,
	`customerId` int,
	`deliveryDate` bigint NOT NULL,
	`status` enum('bestellt','geliefert','storniert','fehler') NOT NULL DEFAULT 'bestellt',
	`isAutomatic` boolean NOT NULL DEFAULT false,
	`tireDetails` text,
	`errorMessage` text,
	`orderedBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `rela_orders_id` PRIMARY KEY(`id`)
);
