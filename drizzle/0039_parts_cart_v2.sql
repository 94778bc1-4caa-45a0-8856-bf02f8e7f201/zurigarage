-- Migration: Upgrade parts_cart from old schema (partId/supplierId) to new schema (direct article data)
-- Also create parts_orders and parts_order_items tables

-- Step 1: Drop old parts_cart table (no important data in it)
DROP TABLE IF EXISTS `parts_cart`;

-- Step 2: Create new parts_cart with direct article data
CREATE TABLE `parts_cart` (
  `id` int AUTO_INCREMENT NOT NULL,
  `userId` int NOT NULL,
  `artikelNr` varchar(100) NOT NULL,
  `oeNummer` varchar(500) NOT NULL DEFAULT '',
  `bezeichnung` varchar(500) NOT NULL,
  `hersteller` varchar(100) NOT NULL,
  `source` varchar(100) NOT NULL,
  `preis` decimal(10,2) NOT NULL,
  `listenpreis` decimal(10,2) NOT NULL DEFAULT '0',
  `rabatt` decimal(5,2) NOT NULL DEFAULT '0',
  `menge` int NOT NULL DEFAULT 1,
  `verfuegbarkeit` varchar(50) NOT NULL DEFAULT '',
  `lieferzeitStunden` int NOT NULL DEFAULT 0,
  `lagerbestand` int NOT NULL DEFAULT 0,
  `createdAt` timestamp NOT NULL DEFAULT (now()),
  `updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `parts_cart_id` PRIMARY KEY(`id`)
);

-- Step 3: Create parts_orders table
CREATE TABLE IF NOT EXISTS `parts_orders` (
  `id` int AUTO_INCREMENT NOT NULL,
  `userId` int NOT NULL,
  `source` varchar(100) NOT NULL,
  `status` enum('pending','ordered','delivered','cancelled') NOT NULL DEFAULT 'pending',
  `totalPreis` decimal(10,2) NOT NULL,
  `anzahlArtikel` int NOT NULL,
  `notizen` text,
  `createdAt` timestamp NOT NULL DEFAULT (now()),
  `updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `parts_orders_id` PRIMARY KEY(`id`)
);

-- Step 4: Create parts_order_items table
CREATE TABLE IF NOT EXISTS `parts_order_items` (
  `id` int AUTO_INCREMENT NOT NULL,
  `orderId` int NOT NULL,
  `artikelNr` varchar(100) NOT NULL,
  `oeNummer` varchar(500) NOT NULL DEFAULT '',
  `bezeichnung` varchar(500) NOT NULL,
  `hersteller` varchar(100) NOT NULL,
  `source` varchar(100) NOT NULL,
  `preis` decimal(10,2) NOT NULL,
  `listenpreis` decimal(10,2) NOT NULL DEFAULT '0',
  `menge` int NOT NULL DEFAULT 1,
  `createdAt` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `parts_order_items_id` PRIMARY KEY(`id`)
);
