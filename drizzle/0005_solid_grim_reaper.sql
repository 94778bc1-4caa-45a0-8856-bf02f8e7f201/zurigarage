ALTER TABLE `appointments` ADD `rimType` varchar(50) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `appointments` ADD `tireSource` varchar(50) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `appointments` ADD `sizeCategory` varchar(20) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `appointments` ADD `isRunflat` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `appointments` ADD `wheelCount` int DEFAULT 4 NOT NULL;