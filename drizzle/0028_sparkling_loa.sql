CREATE TABLE `company_settings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`companyName` varchar(255) NOT NULL DEFAULT 'Züri Garage',
	`street` varchar(255),
	`plz` varchar(10),
	`city` varchar(100),
	`phone` varchar(50),
	`email` varchar(320),
	`website` varchar(255),
	`iban` varchar(34),
	`bankName` varchar(255),
	`mwstNr` varchar(30),
	`logoUrl` text,
	`qrIban` varchar(34),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `company_settings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `employee_permissions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`permission` varchar(100) NOT NULL,
	`granted` boolean NOT NULL DEFAULT true,
	`grantedBy` int,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `employee_permissions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `parking_contracts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`parkingSpaceId` int NOT NULL,
	`customerId` int,
	`tenantName` varchar(255) NOT NULL,
	`tenantPhone` varchar(50),
	`tenantEmail` varchar(320),
	`startDate` timestamp NOT NULL,
	`endDate` timestamp,
	`monthlyRent` int NOT NULL,
	`deposit` int DEFAULT 0,
	`depositPaid` boolean DEFAULT false,
	`nebenkosten` int DEFAULT 0,
	`reinigungskosten` int DEFAULT 0,
	`status` enum('aktiv','gekuendigt','beendet') NOT NULL DEFAULT 'aktiv',
	`kuendigungsDatum` timestamp,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `parking_contracts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `parking_payments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`contractId` int NOT NULL,
	`parkingSpaceId` int NOT NULL,
	`month` int NOT NULL,
	`year` int NOT NULL,
	`rentAmount` int NOT NULL,
	`nebenkostenAmount` int DEFAULT 0,
	`reinigungAmount` int DEFAULT 0,
	`totalAmount` int NOT NULL,
	`status` enum('offen','bezahlt','gemahnt') NOT NULL DEFAULT 'offen',
	`paidAt` timestamp,
	`paymentMethod` varchar(50),
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `parking_payments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `parking_spaces` (
	`id` int AUTO_INCREMENT NOT NULL,
	`number` varchar(20) NOT NULL,
	`type` enum('mietparkplatz','depot','kundenparkplatz') NOT NULL DEFAULT 'mietparkplatz',
	`status` enum('frei','vermietet','reserviert','gesperrt') NOT NULL DEFAULT 'frei',
	`location` varchar(100),
	`notes` text,
	`monthlyBaseCost` int DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `parking_spaces_id` PRIMARY KEY(`id`)
);
