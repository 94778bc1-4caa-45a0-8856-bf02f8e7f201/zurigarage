CREATE TABLE `inventory_items` (
	`id` int AUTO_INCREMENT NOT NULL,
	`artikelNr` varchar(50) NOT NULL,
	`name` varchar(255) NOT NULL,
	`description` text,
	`category` varchar(100) NOT NULL DEFAULT 'Allgemein',
	`unit` varchar(20) NOT NULL DEFAULT 'Stk.',
	`purchasePrice` int NOT NULL DEFAULT 0,
	`sellingPrice` int NOT NULL DEFAULT 0,
	`stock` int NOT NULL DEFAULT 0,
	`minStock` int NOT NULL DEFAULT 0,
	`maxStock` int NOT NULL DEFAULT 0,
	`location` varchar(100) NOT NULL DEFAULT '',
	`supplierId` int,
	`supplierArtikelNr` varchar(100) NOT NULL DEFAULT '',
	`barcode` varchar(50) NOT NULL DEFAULT '',
	`tecDocNr` varchar(50) NOT NULL DEFAULT '',
	`oeNumber` varchar(100) NOT NULL DEFAULT '',
	`isActive` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `inventory_items_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `inventory_movements` (
	`id` int AUTO_INCREMENT NOT NULL,
	`itemId` int NOT NULL,
	`movementType` enum('eingang','ausgang','korrektur','retoure','inventur') NOT NULL,
	`quantity` int NOT NULL,
	`stockAfter` int NOT NULL DEFAULT 0,
	`reference` varchar(255) NOT NULL DEFAULT '',
	`workOrderId` int,
	`supplierOrderId` int,
	`unitPrice` int NOT NULL DEFAULT 0,
	`notes` text,
	`userId` int,
	`userName` varchar(255) NOT NULL DEFAULT '',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `inventory_movements_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `supplier_order_items` (
	`id` int AUTO_INCREMENT NOT NULL,
	`supplierOrderId` int NOT NULL,
	`inventoryItemId` int,
	`artikelNr` varchar(100) NOT NULL,
	`description` varchar(500) NOT NULL,
	`quantity` int NOT NULL DEFAULT 1,
	`quantityReceived` int NOT NULL DEFAULT 0,
	`unit` varchar(20) NOT NULL DEFAULT 'Stk.',
	`unitPrice` int NOT NULL DEFAULT 0,
	`totalPrice` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `supplier_order_items_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `supplier_orders` (
	`id` int AUTO_INCREMENT NOT NULL,
	`supplierId` int NOT NULL,
	`workOrderId` int,
	`supplierOrderNumber` varchar(100) NOT NULL DEFAULT '',
	`internalReference` varchar(100) NOT NULL DEFAULT '',
	`status` enum('entwurf','bestellt','bestaetigt','versendet','geliefert','teilgeliefert','storniert') NOT NULL DEFAULT 'entwurf',
	`totalAmount` int NOT NULL DEFAULT 0,
	`orderDate` bigint,
	`expectedDelivery` bigint,
	`actualDelivery` bigint,
	`deliveryNote` varchar(100) NOT NULL DEFAULT '',
	`notes` text,
	`orderedBy` int,
	`orderedByName` varchar(255) NOT NULL DEFAULT '',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `supplier_orders_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `suppliers` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(255) NOT NULL,
	`supplierType` enum('teilelieferant','oe_teile','werkstattdaten','kalkulation','teilekatalog','werkstattbedarf','schmierstoffe','werkstattnetz','grosshandel') NOT NULL DEFAULT 'teilelieferant',
	`website` varchar(500) NOT NULL DEFAULT '',
	`apiUrl` varchar(500) NOT NULL DEFAULT '',
	`logoUrl` text,
	`description` text,
	`connectionStatus` enum('nicht_konfiguriert','konfiguriert','verbunden','fehler') NOT NULL DEFAULT 'nicht_konfiguriert',
	`credentials` text,
	`lastConnectionTest` timestamp,
	`accountNumber` varchar(100) NOT NULL DEFAULT '',
	`contactPerson` varchar(255) NOT NULL DEFAULT '',
	`contactEmail` varchar(320) NOT NULL DEFAULT '',
	`contactPhone` varchar(50) NOT NULL DEFAULT '',
	`sortOrder` int NOT NULL DEFAULT 0,
	`isActive` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `suppliers_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `time_entries` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`workOrderId` int,
	`entryType` enum('arbeit','pause','fahrt','reinigung','verwaltung') NOT NULL DEFAULT 'arbeit',
	`startTime` bigint NOT NULL,
	`endTime` bigint,
	`breakMinutes` int NOT NULL DEFAULT 0,
	`description` varchar(500) NOT NULL DEFAULT '',
	`isQrScan` boolean NOT NULL DEFAULT false,
	`targetMinutes` int NOT NULL DEFAULT 0,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `time_entries_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `workshop_resources` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(255) NOT NULL,
	`resourceType` enum('hebebuehne','arbeitsplatz','spezialwerkzeug','diagnose','lackierkabine') NOT NULL,
	`status` enum('verfuegbar','belegt','wartung','defekt') NOT NULL DEFAULT 'verfuegbar',
	`description` text,
	`sortOrder` int NOT NULL DEFAULT 0,
	`isActive` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `workshop_resources_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `workshop_slots` (
	`id` int AUTO_INCREMENT NOT NULL,
	`resourceId` int NOT NULL,
	`workOrderId` int,
	`mechanicId` int,
	`mechanicName` varchar(255) NOT NULL DEFAULT '',
	`startTime` bigint NOT NULL,
	`endTime` bigint NOT NULL,
	`title` varchar(500) NOT NULL DEFAULT '',
	`status` enum('geplant','aktiv','abgeschlossen','storniert') NOT NULL DEFAULT 'geplant',
	`color` varchar(20) NOT NULL DEFAULT '#3b82f6',
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `workshop_slots_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `customers` ADD `companyName` varchar(255) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `customers` ADD `customerType` enum('privat','firma','flotte') DEFAULT 'privat' NOT NULL;--> statement-breakpoint
ALTER TABLE `customers` ADD `vatNumber` varchar(50) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `customers` ADD `paymentTerms` varchar(100) DEFAULT '30 Tage netto' NOT NULL;--> statement-breakpoint
ALTER TABLE `customers` ADD `preferredContact` enum('telefon','email','whatsapp','sms') DEFAULT 'telefon';