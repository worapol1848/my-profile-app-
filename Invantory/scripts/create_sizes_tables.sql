-- สร้างตาราง sizes
CREATE TABLE IF NOT EXISTS sizes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(10) NOT NULL UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- เพิ่มข้อมูลไซต์เริ่มต้น
INSERT INTO sizes (name) VALUES 
('36'), ('37'), ('38'), ('39'), ('40'), 
('41'), ('42'), ('43'), ('44'), ('45'), ('46'),
('S'), ('M'), ('L'), ('XL'), ('XXL')
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- สร้างตาราง product_sizes สำหรับเก็บสต็อกตามไซต์
CREATE TABLE IF NOT EXISTS product_sizes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    product_id INT NOT NULL,
    size_id INT NOT NULL,
    stock_quantity INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES inventory(id) ON DELETE CASCADE,
    FOREIGN KEY (size_id) REFERENCES sizes(id) ON DELETE CASCADE,
    UNIQUE KEY unique_product_size (product_id, size_id)
);

-- เพิ่มคอลัมน์ size_id ใน cart_items
ALTER TABLE cart_items 
ADD COLUMN size_id INT NULL,
ADD FOREIGN KEY (size_id) REFERENCES sizes(id) ON DELETE SET NULL;

-- เพิ่มคอลัมน์ size_id ใน order_items
ALTER TABLE order_items 
ADD COLUMN size_id INT NULL,
ADD FOREIGN KEY (size_id) REFERENCES sizes(id) ON DELETE SET NULL;

-- เพิ่มคอลัมน์ size_name ใน order_items เพื่อเก็บชื่อไซต์
ALTER TABLE order_items 
ADD COLUMN size_name VARCHAR(10) NULL;

-- เพิ่มคอลัมน์ size_name ใน cart_items เพื่อเก็บชื่อไซต์
ALTER TABLE cart_items 
ADD COLUMN size_name VARCHAR(10) NULL;

-- ลบคอลัมน์ sizes ออกจาก inventory table (เพราะจะใช้ตาราง product_sizes แทน)
-- ALTER TABLE inventory DROP COLUMN sizes;

-- ลบคอลัมน์ orderName ออกจาก inventory table
-- ALTER TABLE inventory DROP COLUMN orderName;

-- สร้าง view สำหรับแสดงข้อมูลสินค้าพร้อมสต็อกรวม
CREATE VIEW product_stock_view AS
SELECT 
    i.id,
    i.name,
    i.category,
    i.location,
    i.image,
    i.status,
    i.brand,
    i.productCode,
    i.lastUpdate,
    i.description,
    i.price,
    COALESCE(SUM(ps.stock_quantity), 0) as total_stock,
    GROUP_CONCAT(DISTINCT s.name ORDER BY s.name SEPARATOR ',') as available_sizes
FROM inventory i
LEFT JOIN product_sizes ps ON i.id = ps.product_id
LEFT JOIN sizes s ON ps.size_id = s.id AND ps.stock_quantity > 0
GROUP BY i.id, i.name, i.category, i.location, i.image, i.status, i.brand, i.productCode, i.lastUpdate, i.description, i.price;

