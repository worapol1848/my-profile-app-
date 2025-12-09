-- ========================================
-- โครงสร้างฐานข้อมูลสำหรับระบบ VELIN (MySQL)
-- อ้างอิงจากข้อมูลจริงในโปรเจค
-- ========================================

-- สร้างฐานข้อมูล (ถ้ายังไม่มี)
CREATE DATABASE IF NOT EXISTS `VELIN` 
CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE `VELIN`;

-- ========================================
-- 0. ตาราง store_info (ข้อมูลร้าน VELIN)
-- ========================================
CREATE TABLE IF NOT EXISTS `store_info` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `store_name` VARCHAR(100) NOT NULL DEFAULT 'VELIN',
  `store_description` TEXT,
  `store_address` TEXT,
  `store_phone` VARCHAR(20),
  `store_email` VARCHAR(100),
  `store_logo` VARCHAR(255),
  `store_website` VARCHAR(255),
  `tax_id` VARCHAR(20),
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- เพิ่มข้อมูลร้าน VELIN
INSERT IGNORE INTO `store_info` (`store_name`, `store_description`, `store_address`, `store_phone`, `store_email`) VALUES 
('VELIN', 'ร้านขายรองเท้าแฟชั่นคุณภาพสูง', 'ที่อยู่ร้าน VELIN', '02-xxx-xxxx', 'info@velin.com');

-- ========================================
-- 1. ตาราง users (ผู้ใช้)
-- ========================================
CREATE TABLE IF NOT EXISTS `users` (
  `user_id` INT AUTO_INCREMENT PRIMARY KEY,
  `username` VARCHAR(50) NOT NULL UNIQUE,
  `email` VARCHAR(100) NOT NULL UNIQUE,
  `password` VARCHAR(255) NOT NULL,
  `role` ENUM('admin', 'user') DEFAULT 'user',
  `address` TEXT,
  `phone` VARCHAR(20),
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- ========================================
-- 2. ตาราง user_addresses (ที่อยู่ผู้ใช้)
-- ========================================
CREATE TABLE IF NOT EXISTS `user_addresses` (
  `address_id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL,
  `full_name` VARCHAR(255) NOT NULL,
  `phone_number` VARCHAR(20) NOT NULL,
  `province` VARCHAR(100) NOT NULL,
  `district` VARCHAR(100) NOT NULL,
  `subdistrict` VARCHAR(100) NOT NULL,
  `postal_code` VARCHAR(10) NOT NULL,
  `house_number` VARCHAR(255) NOT NULL,
  `address_line` TEXT NOT NULL,
  `is_default` TINYINT(1) DEFAULT 0,
  `address_label` ENUM('home', 'work', 'other') DEFAULT 'home',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`user_id`) ON DELETE CASCADE
);

-- ========================================
-- 3. ตาราง sizes (ขนาดสินค้า)
-- ========================================
CREATE TABLE IF NOT EXISTS `sizes` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(50) NOT NULL UNIQUE,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ========================================
-- 4. ตาราง inventory (สินค้า)
-- ========================================
CREATE TABLE IF NOT EXISTS `inventory` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(150) NOT NULL,
  `price` DECIMAL(10,2) DEFAULT 0,
  `category` VARCHAR(100),
  `location` VARCHAR(100),
  `image` VARCHAR(255),
  `status` VARCHAR(50) DEFAULT 'Active',
  `brand` VARCHAR(100),
  `productCode` VARCHAR(50),
  `total_stock` INT DEFAULT 0,
  `available_sizes` VARCHAR(255) DEFAULT '',
  `lastUpdate` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `description` VARCHAR(150),
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- ========================================
-- 5. ตาราง product_sizes (สต็อกแยกตามขนาด)
-- ========================================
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

-- ========================================
-- 6. ตาราง cart_items (สินค้าในตะกร้า)
-- ========================================
CREATE TABLE IF NOT EXISTS `cart_items` (
  `cart_id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL,
  `product_id` INT NOT NULL,
  `quantity` INT NOT NULL DEFAULT 1,
  `size_id` INT DEFAULT NULL,
  `added_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`user_id`) ON DELETE CASCADE,
  FOREIGN KEY (`product_id`) REFERENCES `inventory`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`size_id`) REFERENCES `sizes`(`id`) ON DELETE CASCADE
);

-- ========================================
-- 7. ตาราง orders (คำสั่งซื้อ)
-- ========================================
CREATE TABLE IF NOT EXISTS `orders` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `order_id` VARCHAR(50) UNIQUE NOT NULL,
  `user_id` INT NOT NULL,
  `total_amount` DECIMAL(10,2) NOT NULL,
  `payment_method` VARCHAR(50) NOT NULL,
  `shipping_address` TEXT NOT NULL,
  `phone_number` VARCHAR(20),
  `notes` TEXT,
  `slip_image` TEXT DEFAULT NULL,
  `status` ENUM('pending', 'confirmed', 'shipped', 'delivered', 'cancelled') DEFAULT 'pending',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`user_id`) ON DELETE CASCADE
);

-- ========================================
-- 8. ตาราง order_items (รายการสินค้าในคำสั่งซื้อ)
-- ========================================
CREATE TABLE IF NOT EXISTS `order_items` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `order_id` INT NOT NULL,
  `product_id` INT NOT NULL,
  `product_name` VARCHAR(255) NOT NULL,
  `quantity` INT NOT NULL,
  `price` DECIMAL(10,2) NOT NULL,
  `subtotal` DECIMAL(10,2) NOT NULL,
  `size_id` INT DEFAULT NULL,
  `size_name` VARCHAR(50) DEFAULT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`product_id`) REFERENCES `inventory`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`size_id`) REFERENCES `sizes`(`id`) ON DELETE SET NULL
);

-- ========================================
-- เพิ่มข้อมูลเริ่มต้น
-- ========================================

-- เพิ่มขนาดรองเท้าพื้นฐาน
INSERT IGNORE INTO `sizes` (`name`) VALUES 
('36'), ('37'), ('38'), ('39'), ('40'), ('41'), ('42'), ('43'), ('44'), ('45'),
('XS'), ('S'), ('M'), ('L'), ('XL'), ('XXL');

-- เพิ่มผู้ใช้ admin เริ่มต้น (ใช้ข้อมูลจาก .env)
INSERT IGNORE INTO `users` (`username`, `email`, `password`, `role`) VALUES 
('admin', 'admin@velin.com', '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'admin');

-- เพิ่มสินค้าตัวอย่างสำหรับร้าน VELIN (รองเท้าล้วนๆ)
INSERT IGNORE INTO `inventory` (`name`, `price`, `category`, `brand`, `location`, `total_stock`, `description`) VALUES 
-- รองเท้าจากรูปที่แสดง
('New Balance 530 White Silver', 3200.00, 'รองเท้า', 'New Balance', 'ชั้นวาง A1', 0, 'รองเท้าผ้าใบสีขาวพร้อมลายเงิน'),
('Air Jordan 4 Yellow Thunder', 4500.00, 'รองเท้า', 'Jordan', 'ชั้นวาง B2', 0, 'รองเท้าผ้าใบสีเหลืองพร้อมลายเทา'),
('Puma Blue Suede Classic', 2800.00, 'รองเท้า', 'Puma', 'ชั้นวาง C3', 0, 'รองเท้าผ้าใบสีน้ำเงินพร้อมลายขาว'),
('Air Jordan 4 University Blue', 4200.00, 'รองเท้า', 'Jordan', 'ชั้นวาง B1', 0, 'รองเท้าผ้าใบสีฟ้าพร้อมลายเทา'),
('Adidas Samba White Gum', 2500.00, 'รองเท้า', 'Adidas', 'ชั้นวาง D1', 0, 'รองเท้าผ้าใบสีขาวพร้อมพื้นยางสีน้ำตาล'),
('New Balance 990v5 Grey', 3800.00, 'รองเท้า', 'New Balance', 'ชั้นวาง A2', 0, 'รองเท้าวิ่งสีเทาพร้อมเทคโนโลยี ENCAP'),
('Air Jordan 1 Low Bred', 3500.00, 'รองเท้า', 'Jordan', 'ชั้นวาง B3', 0, 'รองเท้าผ้าใบสีดำ-ขาว-แดง');

-- เพิ่มสต็อกสินค้าตัวอย่าง (รองเท้าทั้งหมด)
INSERT IGNORE INTO `product_sizes` (`product_id`, `size_id`, `stock_quantity`) VALUES 
-- New Balance 530 White Silver ขนาด 36-42
(1, 1, 5), (1, 2, 8), (1, 3, 10), (1, 4, 12), (1, 5, 8), (1, 6, 6), (1, 7, 4),
-- Air Jordan 4 Yellow Thunder ขนาด 37-43
(2, 2, 3), (2, 3, 6), (2, 4, 8), (2, 5, 10), (2, 6, 7), (2, 7, 5), (2, 8, 3),
-- Puma Blue Suede Classic ขนาด 36-41
(3, 1, 4), (3, 2, 7), (3, 3, 9), (3, 4, 11), (3, 5, 8), (3, 6, 5),
-- Air Jordan 4 University Blue ขนาด 37-43
(4, 2, 2), (4, 3, 5), (4, 4, 7), (4, 5, 9), (4, 6, 6), (4, 7, 4), (4, 8, 2),
-- Adidas Samba White Gum ขนาด 36-42
(5, 1, 6), (5, 2, 9), (5, 3, 12), (5, 4, 15), (5, 5, 10), (5, 6, 7), (5, 7, 5),
-- New Balance 990v5 Grey ขนาด 37-43
(6, 2, 4), (6, 3, 7), (6, 4, 9), (6, 5, 11), (6, 6, 8), (6, 7, 6), (6, 8, 3),
-- Air Jordan 1 Low Bred ขนาด 36-42
(7, 1, 3), (7, 2, 6), (7, 3, 8), (7, 4, 10), (7, 5, 7), (7, 6, 5), (7, 7, 3);

-- อัปเดต total_stock และ available_sizes
UPDATE `inventory` 
SET `total_stock` = COALESCE((
  SELECT SUM(`stock_quantity`) 
  FROM `product_sizes` 
  WHERE `product_sizes`.`product_id` = `inventory`.`id`
), 0),
`available_sizes` = COALESCE((
  SELECT GROUP_CONCAT(`s`.`name` ORDER BY `s`.`name` SEPARATOR ',')
  FROM `product_sizes` `ps`
  JOIN `sizes` `s` ON `ps`.`size_id` = `s`.`id`
  WHERE `ps`.`product_id` = `inventory`.`id` AND `ps`.`stock_quantity` > 0
), '');

-- ========================================
-- สร้าง Indexes เพื่อเพิ่มประสิทธิภาพ
-- ========================================
CREATE INDEX IF NOT EXISTS `idx_users_username` ON `users`(`username`);
CREATE INDEX IF NOT EXISTS `idx_users_email` ON `users`(`email`);
CREATE INDEX IF NOT EXISTS `idx_inventory_name` ON `inventory`(`name`);
CREATE INDEX IF NOT EXISTS `idx_inventory_brand` ON `inventory`(`brand`);
CREATE INDEX IF NOT EXISTS `idx_inventory_category` ON `inventory`(`category`);
CREATE INDEX IF NOT EXISTS `idx_orders_user_id` ON `orders`(`user_id`);
CREATE INDEX IF NOT EXISTS `idx_orders_status` ON `orders`(`status`);
CREATE INDEX IF NOT EXISTS `idx_order_items_order_id` ON `order_items`(`order_id`);
CREATE INDEX IF NOT EXISTS `idx_order_items_product_id` ON `order_items`(`product_id`);
CREATE INDEX IF NOT EXISTS `idx_cart_items_user_id` ON `cart_items`(`user_id`);
CREATE INDEX IF NOT EXISTS `idx_product_sizes_product_id` ON `product_sizes`(`product_id`);
CREATE INDEX IF NOT EXISTS `idx_product_sizes_size_id` ON `product_sizes`(`size_id`);

-- ========================================
-- แสดงผลลัพธ์
-- ========================================
SELECT 'Database VELIN created successfully!' as message;
SELECT 'Store Information:' as info;
SELECT * FROM `store_info`;
SELECT 'Tables created:' as info;
SELECT TABLE_NAME as table_name FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = 'VELIN' ORDER BY TABLE_NAME;
