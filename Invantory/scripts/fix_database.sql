-- ลบ orderName column จาก inventory table (ใช้ dynamic SQL)
SET @sql = (SELECT IF(
    (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS 
     WHERE TABLE_SCHEMA = DATABASE() 
     AND TABLE_NAME = 'inventory' 
     AND COLUMN_NAME = 'orderName') > 0,
    'ALTER TABLE `inventory` DROP COLUMN `orderName`',
    'SELECT "orderName column does not exist" as message'
));
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- ลบ stock column เก่าจาก inventory table (ถ้ามี)
SET @sql = (SELECT IF(
    (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS 
     WHERE TABLE_SCHEMA = DATABASE() 
     AND TABLE_NAME = 'inventory' 
     AND COLUMN_NAME = 'stock') > 0,
    'ALTER TABLE `inventory` DROP COLUMN `stock`',
    'SELECT "stock column does not exist" as message'
));
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- ลบ sizes column เก่าจาก inventory table (ถ้ามี)
SET @sql = (SELECT IF(
    (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS 
     WHERE TABLE_SCHEMA = DATABASE() 
     AND TABLE_NAME = 'inventory' 
     AND COLUMN_NAME = 'sizes') > 0,
    'ALTER TABLE `inventory` DROP COLUMN `sizes`',
    'SELECT "sizes column does not exist" as message'
));
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- เพิ่ม total_stock column ถ้ายังไม่มี
SET @sql = (SELECT IF(
    (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS 
     WHERE TABLE_SCHEMA = DATABASE() 
     AND TABLE_NAME = 'inventory' 
     AND COLUMN_NAME = 'total_stock') = 0,
    'ALTER TABLE `inventory` ADD COLUMN `total_stock` INT DEFAULT 0',
    'SELECT "total_stock column already exists" as message'
));
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- เพิ่ม available_sizes column ถ้ายังไม่มี
SET @sql = (SELECT IF(
    (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS 
     WHERE TABLE_SCHEMA = DATABASE() 
     AND TABLE_NAME = 'inventory' 
     AND COLUMN_NAME = 'available_sizes') = 0,
    'ALTER TABLE `inventory` ADD COLUMN `available_sizes` TEXT DEFAULT NULL',
    'SELECT "available_sizes column already exists" as message'
));
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- อัปเดต total_stock จาก product_sizes table
UPDATE `inventory` i 
SET `total_stock` = (
    SELECT COALESCE(SUM(ps.stock_quantity), 0) 
    FROM `product_sizes` ps 
    WHERE ps.product_id = i.id
);

-- อัปเดต available_sizes จาก product_sizes table
UPDATE `inventory` i 
SET `available_sizes` = (
    SELECT GROUP_CONCAT(DISTINCT s.name ORDER BY s.name SEPARATOR ',') 
    FROM `product_sizes` ps 
    JOIN `sizes` s ON ps.size_id = s.id 
    WHERE ps.product_id = i.id
);