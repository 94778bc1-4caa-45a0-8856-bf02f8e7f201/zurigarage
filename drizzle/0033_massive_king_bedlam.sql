CREATE TABLE `bank_import_logs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`bankAccountId` int NOT NULL,
	`fileName` varchar(255) NOT NULL,
	`fileFormat` enum('camt053','csv_zkb','csv_postfinance','csv_generic') NOT NULL,
	`transactionCount` int NOT NULL DEFAULT 0,
	`duplicateCount` int NOT NULL DEFAULT 0,
	`errorCount` int NOT NULL DEFAULT 0,
	`errorDetails` text,
	`status` enum('pending','processing','completed','failed') NOT NULL DEFAULT 'pending',
	`importedBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `bank_import_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `bank_transactions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`bankAccountId` int NOT NULL,
	`importLogId` int,
	`bookingDate` varchar(10) NOT NULL,
	`valueDate` varchar(10),
	`amount` decimal(12,2) NOT NULL,
	`currency` varchar(3) NOT NULL DEFAULT 'CHF',
	`creditDebit` enum('credit','debit') NOT NULL,
	`counterpartyName` text,
	`counterpartyIban` varchar(34),
	`paymentReference` varchar(100),
	`remittanceInfo` text,
	`bankTransactionCode` varchar(20),
	`endToEndId` varchar(64),
	`matchStatus` enum('unmatched','auto_matched','manual_matched','ignored') NOT NULL DEFAULT 'unmatched',
	`matchedInvoiceId` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `bank_transactions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `payment_matches` (
	`id` int AUTO_INCREMENT NOT NULL,
	`bankTransactionId` int NOT NULL,
	`invoiceId` int NOT NULL,
	`matchedAmount` decimal(12,2) NOT NULL,
	`matchType` enum('auto_reference','auto_amount','manual') NOT NULL,
	`confidence` int NOT NULL DEFAULT 0,
	`matchedBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `payment_matches_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `salary_records` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`month` varchar(7) NOT NULL,
	`workedHours` decimal(8,2) NOT NULL,
	`targetHours` decimal(8,2) NOT NULL,
	`overtimeHours` decimal(8,2) NOT NULL DEFAULT '0',
	`grossSalary` decimal(10,2) NOT NULL,
	`ahvDeduction` decimal(8,2) NOT NULL DEFAULT '0',
	`alvDeduction` decimal(8,2) NOT NULL DEFAULT '0',
	`bvgDeduction` decimal(8,2) NOT NULL DEFAULT '0',
	`nbuDeduction` decimal(8,2) NOT NULL DEFAULT '0',
	`ktgDeduction` decimal(8,2) NOT NULL DEFAULT '0',
	`otherDeductions` decimal(8,2) NOT NULL DEFAULT '0',
	`totalDeductions` decimal(10,2) NOT NULL,
	`netSalary` decimal(10,2) NOT NULL,
	`salaryStatus` enum('entwurf','freigegeben','ausbezahlt') NOT NULL DEFAULT 'entwurf',
	`notes` text,
	`approvedBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `salary_records_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `salary_settings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`employmentType` enum('stundenlohn','monatslohn') NOT NULL DEFAULT 'stundenlohn',
	`hourlyRate` decimal(8,2),
	`monthlySalary` decimal(10,2),
	`targetHoursPerMonth` decimal(6,2) DEFAULT '173.33',
	`overtimeMultiplier` decimal(4,2) DEFAULT '1.25',
	`ahvRate` decimal(5,3) DEFAULT '5.300',
	`alvRate` decimal(5,3) DEFAULT '1.100',
	`bvgDeduction` decimal(8,2) DEFAULT '0',
	`nbuDeduction` decimal(8,2) DEFAULT '0',
	`ktgDeduction` decimal(8,2) DEFAULT '0',
	`additionalDeductions` text,
	`validFrom` varchar(10) NOT NULL,
	`validUntil` varchar(10),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `salary_settings_id` PRIMARY KEY(`id`)
);
