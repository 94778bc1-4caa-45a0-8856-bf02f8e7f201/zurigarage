ALTER TABLE `quotations` ADD `signatureData` text;--> statement-breakpoint
ALTER TABLE `quotations` ADD `signerName` varchar(255);--> statement-breakpoint
ALTER TABLE `quotations` ADD `signedAt` timestamp;