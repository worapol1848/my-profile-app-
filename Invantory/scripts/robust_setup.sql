-- Simple database setup (MySQL compatible - robust column checks)
USE it_std6530251103;

-- Create sizes table
CREATE TABLE IF NOT EXISTS `sizes` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(50) NOT NULL UNIQUE
);

-- Create product_sizes table
CREATE TABLE IF NOT EXISTS `product_sizes` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `product_id` INT NOT NULL,
  `size_id` INT NOT NULL,
  `stock_quantity` INT NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`product_id`) REFERENCES `inventory`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`size_id`) REFERENCES `sizes`(`id`) ON DELETE CASCADE,
  UNIQUE (`product_id`, `size_id`)
);

-- Insert common sizes
INSERT IGNORE INTO `sizes` (`name`) VALUES 
('36'), ('37'), ('38'), ('39'), ('40'), ('41'), ('42'), ('43'), ('44'), ('45'),
('XS'), ('S'), ('M'), ('L'), ('XL'), ('XXL');

-- Add size_id to order_items (Check if column exists first)
SET @sql = (SELECT IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS 
   WHERE TABLE_SCHEMA = DATABASE() 
   AND TABLE_NAME = 'order_items' 
   AND COLUMN_NAME = 'size_id') = 0,
  'ALTER TABLE `order_items` ADD COLUMN `size_id` INT DEFAULT NULL',
  'SELECT 1' -- Do nothing if column exists
));
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Add foreign key constraint for order_items (Check if constraint exists first)
SET @sql = (SELECT IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS 
   WHERE CONSTRAINT_SCHEMA = DATABASE() 
   AND TABLE_NAME = 'order_items' 
   AND CONSTRAINT_NAME = 'fk_order_item_size') = 0,
  'ALTER TABLE `order_items` ADD CONSTRAINT `fk_order_item_size` FOREIGN KEY (`size_id`) REFERENCES `sizes`(`id`) ON DELETE SET NULL',
  'SELECT 1'
));
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Add size_id to cart_items (Check if column exists first)
SET @sql = (SELECT IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS 
   WHERE TABLE_SCHEMA = DATABASE() 
   AND TABLE_NAME = 'cart_items' 
   AND COLUMN_NAME = 'size_id') = 0,
  'ALTER TABLE `cart_items` ADD COLUMN `size_id` INT DEFAULT NULL',
  'SELECT 1'
));
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Add foreign key constraint for cart_items (Check if constraint exists first)
SET @sql = (SELECT IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS 
   WHERE CONSTRAINT_SCHEMA = DATABASE() 
   AND TABLE_NAME = 'cart_items' 
   AND CONSTRAINT_NAME = 'fk_cart_item_size') = 0,
  'ALTER TABLE `cart_items` ADD CONSTRAINT `fk_cart_item_size` FOREIGN KEY (`size_id`) REFERENCES `sizes`(`id`) ON DELETE CASCADE',
  'SELECT 1'
));
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

