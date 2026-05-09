CREATE TABLE `attendance_sessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`date` varchar(10) NOT NULL,
	`clockIn` bigint NOT NULL,
	`clockOut` bigint,
	`breakStart` bigint,
	`breakEnd` bigint,
	`breakMinutes` int NOT NULL DEFAULT 0,
	`status` enum('active','on_break','completed') NOT NULL DEFAULT 'active',
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `attendance_sessions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `work_order_time_logs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`workOrderId` int NOT NULL,
	`userId` int NOT NULL,
	`startTime` bigint NOT NULL,
	`endTime` bigint,
	`durationMinutes` int NOT NULL DEFAULT 0,
	`isQrScan` boolean NOT NULL DEFAULT true,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `work_order_time_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `work_order_items` ADD `targetMinutes` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `work_orders` ADD `qrToken` varchar(64);--> statement-breakpoint
ALTER TABLE `work_orders` ADD `isKeyDrop` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `work_orders` ADD `customerSignature` text;--> statement-breakpoint
ALTER TABLE `work_orders` ADD `isConfirmedByService` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `work_orders` ADD `targetMinutesTotal` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `work_orders` ADD `actualMinutesTotal` int DEFAULT 0 NOT NULL;