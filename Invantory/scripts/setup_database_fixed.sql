-- Setup database tables for sizes system (Fixed Version)
USE it_std6530251103;

-- Create sizes table
CREATE TABLE IF NOT EXISTS `sizes` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(50) NOT NULL UNIQUE
);

-- Create product_sizes table to link products with sizes and their stock
CREATE TABLE IF NOT EXISTS `product_sizes` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `product_id` INT NOT NULL,
  `size_id` INT NOT NULL,
  `stock_quantity` INT NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`product_id`) REFERENCES `inventory`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`size_id`) REFERENCES `sizes`(`id`) ON DELETE CASCADE,
  UNIQUE (`product_id`, `size_id`) -- Ensure unique size per product
);

-- Insert common sizes
INSERT IGNORE INTO `sizes` (`name`) VALUES 
('36'), ('37'), ('38'), ('39'), ('40'), ('41'), ('42'), ('43'), ('44'), ('45'),
('XS'), ('S'), ('M'), ('L'), ('XL'), ('XXL');

-- Modify order_items table to include size_id (Step 1: Add column)
ALTER TABLE `order_items`
ADD COLUMN IF NOT EXISTS `size_id` INT DEFAULT NULL;

-- Modify order_items table to include size_id (Step 2: Add foreign key)
ALTER TABLE `order_items`
ADD CONSTRAINT `fk_order_item_size` FOREIGN KEY (`size_id`) REFERENCES `sizes`(`id`) ON DELETE SET NULL;

-- Modify cart_items table to include size_id (Step 1: Add column)
ALTER TABLE `cart_items`
ADD COLUMN IF NOT EXISTS `size_id` INT DEFAULT NULL;

-- Modify cart_items table to include size_id (Step 2: Add foreign key)
ALTER TABLE `cart_items`
ADD CONSTRAINT `fk_cart_item_size` FOREIGN KEY (`size_id`) REFERENCES `sizes`(`id`) ON DELETE CASCADE;

-- Add description column to inventory if it doesn't exist
ALTER TABLE `inventory`
ADD COLUMN IF NOT EXISTS `description` TEXT DEFAULT NULL;

-- Add lastUpdate column to inventory if it doesn't exist
ALTER TABLE `inventory`
ADD COLUMN IF NOT EXISTS `lastUpdate` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP;

-- Add productCode column to inventory if it doesn't exist
ALTER TABLE `inventory`
ADD COLUMN IF NOT EXISTS `productCode` VARCHAR(255) DEFAULT NULL;

-- Add brand column to inventory if it doesn't exist
ALTER TABLE `inventory`
ADD COLUMN IF NOT EXISTS `brand` VARCHAR(255) DEFAULT NULL;

-- Add status column to inventory if it doesn't exist
ALTER TABLE `inventory`
ADD COLUMN IF NOT EXISTS `status` VARCHAR(50) DEFAULT 'Active';

-- Add category column to inventory if it doesn't exist
ALTER TABLE `inventory`
ADD COLUMN IF NOT EXISTS `category` VARCHAR(255) DEFAULT NULL;

-- Add location column to inventory if it doesn't exist
ALTER TABLE `inventory`
ADD COLUMN IF NOT EXISTS `location` VARCHAR(255) DEFAULT NULL;

-- Add image column to inventory if it doesn't exist
ALTER TABLE `inventory`
ADD COLUMN IF NOT EXISTS `image` VARCHAR(255) DEFAULT NULL;

-- Add price column to inventory if it doesn't exist
ALTER TABLE `inventory`
ADD COLUMN IF NOT EXISTS `price` DECIMAL(10, 2) DEFAULT 0.00;

-- Add created_at and updated_at to inventory if they don't exist
ALTER TABLE `inventory`
ADD COLUMN IF NOT EXISTS `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE `inventory`
ADD COLUMN IF NOT EXISTS `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP;

