ALTER TABLE `appointments` ADD `vehicleType` varchar(100) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `appointments` ADD `tireSize` varchar(50) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `appointments` ADD `customerRemarks` text;