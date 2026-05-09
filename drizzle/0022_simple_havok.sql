CREATE TABLE `inca_push_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`appointmentId` int NOT NULL,
	`customerName` varchar(255) NOT NULL,
	`licensePlate` varchar(50) NOT NULL,
	`serviceType` enum('reifenmontage','raedermontage') NOT NULL,
	`appointmentDate` varchar(10) NOT NULL,
	`timeSlot` varchar(10) NOT NULL,
	`success` boolean NOT NULL DEFAULT false,
	`incaResponse` varchar(50) NOT NULL DEFAULT '',
	`errorMessage` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `inca_push_log_id` PRIMARY KEY(`id`)
);
