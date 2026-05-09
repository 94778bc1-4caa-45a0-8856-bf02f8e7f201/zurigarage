CREATE TABLE `parts_cart` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`partId` int NOT NULL,
	`supplierId` int NOT NULL,
	`menge` int NOT NULL DEFAULT 1,
	`preis` int NOT NULL DEFAULT 0,
	`referenzNr` varchar(100) NOT NULL DEFAULT '',
	`notiz` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `parts_cart_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `parts_catalog` (
	`id` int AUTO_INCREMENT NOT NULL,
	`artikelNr` varchar(100) NOT NULL,
	`oeNummer` varchar(100) NOT NULL DEFAULT '',
	`bezeichnung` varchar(500) NOT NULL,
	`kategorie` varchar(100) NOT NULL DEFAULT '',
	`hersteller` varchar(200) NOT NULL DEFAULT '',
	`fahrzeugtyp` varchar(500) NOT NULL DEFAULT '',
	`ean` varchar(50) NOT NULL DEFAULT '',
	`imageUrl` text,
	`teilTyp` enum('original','ident','universal') NOT NULL DEFAULT 'ident',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `parts_catalog_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `parts_search_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`suchbegriff` varchar(255) NOT NULL,
	`suchtyp` enum('artikelnr','oe_nummer','bezeichnung') NOT NULL DEFAULT 'artikelnr',
	`resultCount` int NOT NULL DEFAULT 0,
	`supplierCount` int NOT NULL DEFAULT 0,
	`cheapestPrice` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `parts_search_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `supplier_prices` (
	`id` int AUTO_INCREMENT NOT NULL,
	`partId` int NOT NULL,
	`supplierId` int NOT NULL,
	`supplierArtikelNr` varchar(100) NOT NULL DEFAULT '',
	`preis` int NOT NULL DEFAULT 0,
	`listenpreis` int NOT NULL DEFAULT 0,
	`rabatt` int NOT NULL DEFAULT 0,
	`verfuegbarkeit` enum('sofort','lager','1-2_tage','3-5_tage','auf_anfrage','nicht_verfuegbar') NOT NULL DEFAULT 'auf_anfrage',
	`lieferzeitStunden` int NOT NULL DEFAULT 0,
	`lagerbestand` int NOT NULL DEFAULT 0,
	`lastUpdated` bigint,
	`isActive` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `supplier_prices_id` PRIMARY KEY(`id`)
);
