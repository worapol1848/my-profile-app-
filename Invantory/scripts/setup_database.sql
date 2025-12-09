-- Setup database tables for sizes system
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

-- Modify order_items table to include size_id (Check if column exists first)
SET @sql = (SELECT IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS 
   WHERE TABLE_SCHEMA = DATABASE() 
   AND TABLE_NAME = 'order_items' 
   AND COLUMN_NAME = 'size_id') = 0,
  'ALTER TABLE `order_items` ADD COLUMN `size_id` INT DEFAULT NULL',
  'SELECT "Column size_id already exists" as message'
));
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Add foreign key constraint for order_items (Check if constraint exists first)
SET @sql = (SELECT IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE 
   WHERE TABLE_SCHEMA = DATABASE() 
   AND TABLE_NAME = 'order_items' 
   AND CONSTRAINT_NAME = 'fk_order_item_size') = 0,
  'ALTER TABLE `order_items` ADD CONSTRAINT `fk_order_item_size` FOREIGN KEY (`size_id`) REFERENCES `sizes`(`id`) ON DELETE SET NULL',
  'SELECT "Constraint fk_order_item_size already exists" as message'
));
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Modify cart_items table to include size_id (Check if column exists first)
SET @sql = (SELECT IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS 
   WHERE TABLE_SCHEMA = DATABASE() 
   AND TABLE_NAME = 'cart_items' 
   AND COLUMN_NAME = 'size_id') = 0,
  'ALTER TABLE `cart_items` ADD COLUMN `size_id` INT DEFAULT NULL',
  'SELECT "Column size_id already exists" as message'
));
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Add foreign key constraint for cart_items (Check if constraint exists first)
SET @sql = (SELECT IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE 
   WHERE TABLE_SCHEMA = DATABASE() 
   AND TABLE_NAME = 'cart_items' 
   AND CONSTRAINT_NAME = 'fk_cart_item_size') = 0,
  'ALTER TABLE `cart_items` ADD CONSTRAINT `fk_cart_item_size` FOREIGN KEY (`size_id`) REFERENCES `sizes`(`id`) ON DELETE CASCADE',
  'SELECT "Constraint fk_cart_item_size already exists" as message'
));
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Add description column to inventory if it doesn't exist
SET @sql = (SELECT IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS 
   WHERE TABLE_SCHEMA = DATABASE() 
   AND TABLE_NAME = 'inventory' 
   AND COLUMN_NAME = 'description') = 0,
  'ALTER TABLE `inventory` ADD COLUMN `description` TEXT DEFAULT NULL',
  'SELECT "Column description already exists" as message'
));
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Add lastUpdate column to inventory if it doesn't exist
SET @sql = (SELECT IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS 
   WHERE TABLE_SCHEMA = DATABASE() 
   AND TABLE_NAME = 'inventory' 
   AND COLUMN_NAME = 'lastUpdate') = 0,
  'ALTER TABLE `inventory` ADD COLUMN `lastUpdate` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP',
  'SELECT "Column lastUpdate already exists" as message'
));
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Add productCode column to inventory if it doesn't exist
SET @sql = (SELECT IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS 
   WHERE TABLE_SCHEMA = DATABASE() 
   AND TABLE_NAME = 'inventory' 
   AND COLUMN_NAME = 'productCode') = 0,
  'ALTER TABLE `inventory` ADD COLUMN `productCode` VARCHAR(255) DEFAULT NULL',
  'SELECT "Column productCode already exists" as message'
));
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Add brand column to inventory if it doesn't exist
SET @sql = (SELECT IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS 
   WHERE TABLE_SCHEMA = DATABASE() 
   AND TABLE_NAME = 'inventory' 
   AND COLUMN_NAME = 'brand') = 0,
  'ALTER TABLE `inventory` ADD COLUMN `brand` VARCHAR(255) DEFAULT NULL',
  'SELECT "Column brand already exists" as message'
));
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Add status column to inventory if it doesn't exist
SET @sql = (SELECT IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS 
   WHERE TABLE_SCHEMA = DATABASE() 
   AND TABLE_NAME = 'inventory' 
   AND COLUMN_NAME = 'status') = 0,
  'ALTER TABLE `inventory` ADD COLUMN `status` VARCHAR(50) DEFAULT "Active"',
  'SELECT "Column status already exists" as message'
));
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Add category column to inventory if it doesn't exist
SET @sql = (SELECT IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS 
   WHERE TABLE_SCHEMA = DATABASE() 
   AND TABLE_NAME = 'inventory' 
   AND COLUMN_NAME = 'category') = 0,
  'ALTER TABLE `inventory` ADD COLUMN `category` VARCHAR(255) DEFAULT NULL',
  'SELECT "Column category already exists" as message'
));
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Add location column to inventory if it doesn't exist
SET @sql = (SELECT IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS 
   WHERE TABLE_SCHEMA = DATABASE() 
   AND TABLE_NAME = 'inventory' 
   AND COLUMN_NAME = 'location') = 0,
  'ALTER TABLE `inventory` ADD COLUMN `location` VARCHAR(255) DEFAULT NULL',
  'SELECT "Column location already exists" as message'
));
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Add image column to inventory if it doesn't exist
SET @sql = (SELECT IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS 
   WHERE TABLE_SCHEMA = DATABASE() 
   AND TABLE_NAME = 'inventory' 
   AND COLUMN_NAME = 'image') = 0,
  'ALTER TABLE `inventory` ADD COLUMN `image` VARCHAR(255) DEFAULT NULL',
  'SELECT "Column image already exists" as message'
));
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Add price column to inventory if it doesn't exist
SET @sql = (SELECT IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS 
   WHERE TABLE_SCHEMA = DATABASE() 
   AND TABLE_NAME = 'inventory' 
   AND COLUMN_NAME = 'price') = 0,
  'ALTER TABLE `inventory` ADD COLUMN `price` DECIMAL(10, 2) DEFAULT 0.00',
  'SELECT "Column price already exists" as message'
));
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Add created_at column to inventory if it doesn't exist
SET @sql = (SELECT IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS 
   WHERE TABLE_SCHEMA = DATABASE() 
   AND TABLE_NAME = 'inventory' 
   AND COLUMN_NAME = 'created_at') = 0,
  'ALTER TABLE `inventory` ADD COLUMN `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP',
  'SELECT "Column created_at already exists" as message'
));
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Add updated_at column to inventory if it doesn't exist
SET @sql = (SELECT IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS 
   WHERE TABLE_SCHEMA = DATABASE() 
   AND TABLE_NAME = 'inventory' 
   AND COLUMN_NAME = 'updated_at') = 0,
  'ALTER TABLE `inventory` ADD COLUMN `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP',
  'SELECT "Column updated_at already exists" as message'
));
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
