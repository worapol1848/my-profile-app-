

-- สร้างฐานข้อมูล (ถ้ายังไม่มี)
IF NOT EXISTS (SELECT * FROM sys.databases WHERE name = 'VELIN')
BEGIN
    CREATE DATABASE [VELIN]
    COLLATE Thai_CI_AS;
END
GO

USE [VELIN];
GO

-- ========================================
-- ลบตารางเก่าที่ไม่ใช้แล้ว (ถ้ามี)
-- ========================================
-- ลบ store_info (ต้องลบ Foreign Keys ก่อน)
IF EXISTS (SELECT * FROM sysobjects WHERE name='store_info' AND xtype='U')
BEGIN
    DECLARE @fkName1 NVARCHAR(255);
    DECLARE @fkTable1 NVARCHAR(255);
    DECLARE @sql1 NVARCHAR(MAX);
    
    DECLARE fk_cursor1 CURSOR FOR
    SELECT 
        fk.name AS FK_Name,
        OBJECT_NAME(fk.parent_object_id) AS Table_Name
    FROM sys.foreign_keys AS fk
    WHERE fk.referenced_object_id = OBJECT_ID('[dbo].[store_info]');
    
    OPEN fk_cursor1;
    FETCH NEXT FROM fk_cursor1 INTO @fkName1, @fkTable1;
    
    WHILE @@FETCH_STATUS = 0
    BEGIN
        SET @sql1 = 'ALTER TABLE [dbo].[' + @fkTable1 + '] DROP CONSTRAINT [' + @fkName1 + ']';
        EXEC sp_executesql @sql1;
        FETCH NEXT FROM fk_cursor1 INTO @fkName1, @fkTable1;
    END;
    
    CLOSE fk_cursor1;
    DEALLOCATE fk_cursor1;
    
    DROP TABLE [store_info];
END
GO

IF EXISTS (SELECT * FROM sysobjects WHERE name='inventory' AND xtype='U')
BEGIN
    -- ลบ Foreign Keys ที่อ้างอิง inventory ก่อน
    DECLARE @fkName NVARCHAR(255);
    DECLARE @fkTable NVARCHAR(255);
    DECLARE @sql NVARCHAR(MAX);
    
    DECLARE fk_cursor CURSOR FOR
    SELECT 
        fk.name AS FK_Name,
        OBJECT_NAME(fk.parent_object_id) AS Table_Name
    FROM sys.foreign_keys AS fk
    WHERE fk.referenced_object_id = OBJECT_ID('[dbo].[inventory]');
    
    OPEN fk_cursor;
    FETCH NEXT FROM fk_cursor INTO @fkName, @fkTable;
    
    WHILE @@FETCH_STATUS = 0
    BEGIN
        SET @sql = 'ALTER TABLE [dbo].[' + @fkTable + '] DROP CONSTRAINT [' + @fkName + ']';
        EXEC sp_executesql @sql;
        FETCH NEXT FROM fk_cursor INTO @fkName, @fkTable;
    END;
    
    CLOSE fk_cursor;
    DEALLOCATE fk_cursor;
    
    DROP TABLE [inventory];
END
GO

-- ========================================
-- 1. ตาราง users (ผู้ใช้)
-- ========================================
IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='users' AND xtype='U')
BEGIN
    CREATE TABLE [users] (
        [user_id] INT IDENTITY(1,1) PRIMARY KEY,
        [username] NVARCHAR(50) NOT NULL UNIQUE,
        [email] NVARCHAR(100) NOT NULL UNIQUE,
        [password] NVARCHAR(255) NOT NULL,
        [role] NVARCHAR(10) DEFAULT 'user' CHECK ([role] IN ('admin', 'user')),
        [address] NTEXT,
        [phone] NVARCHAR(20),
        [created_at] DATETIME2 DEFAULT GETDATE(),
        [updated_at] DATETIME2 DEFAULT GETDATE()
    );
END
GO

-- ========================================
-- 2. ตาราง user_addresses (ที่อยู่ผู้ใช้)
-- ========================================
IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='user_addresses' AND xtype='U')
BEGIN
    CREATE TABLE [user_addresses] (
        [address_id] INT IDENTITY(1,1) PRIMARY KEY,
        [user_id] INT NOT NULL,
        [full_name] NVARCHAR(255) NOT NULL,
        [phone_number] NVARCHAR(20) NOT NULL,
        [province] NVARCHAR(100) NOT NULL,
        [district] NVARCHAR(100) NOT NULL,
        [subdistrict] NVARCHAR(100) NOT NULL,
        [postal_code] NVARCHAR(10) NOT NULL,
        [house_number] NVARCHAR(255) NOT NULL,
        [address_line] NTEXT NOT NULL,
        [is_default] BIT DEFAULT 0,
        [address_label] NVARCHAR(10) DEFAULT 'home' CHECK ([address_label] IN ('home', 'work', 'other')),
        [created_at] DATETIME2 DEFAULT GETDATE(),
        [updated_at] DATETIME2 DEFAULT GETDATE(),
        FOREIGN KEY ([user_id]) REFERENCES [users]([user_id]) ON DELETE CASCADE
    );
END
GO

-- ========================================
-- 3. ตาราง sizes (ขนาดสินค้า)
-- ========================================
IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='sizes' AND xtype='U')
BEGIN
    CREATE TABLE [sizes] (
        [id] INT IDENTITY(1,1) PRIMARY KEY,
        [name] NVARCHAR(50) NOT NULL UNIQUE,
        [created_at] DATETIME2 DEFAULT GETDATE()
    );
END
GO

-- ========================================
-- 4. ตาราง product (สินค้า)
-- ========================================
IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='product' AND xtype='U')
BEGIN
    CREATE TABLE [product] (
        [id] INT IDENTITY(1,1) PRIMARY KEY,
        [name] NVARCHAR(150) NOT NULL,
        [price] DECIMAL(10,2) DEFAULT 0,
        [category] NVARCHAR(100),
        [location] NVARCHAR(100),
        [image] NVARCHAR(255),
        [status] NVARCHAR(50) DEFAULT 'Active',
        [brand] NVARCHAR(100),
        [productCode] NVARCHAR(50),
        [total_stock] INT DEFAULT 0,
        [available_sizes] NVARCHAR(255) DEFAULT '',
        [lastUpdate] DATETIME2 DEFAULT GETDATE(),
        [description] NVARCHAR(150),
        [created_at] DATETIME2 DEFAULT GETDATE(),
        [updated_at] DATETIME2 DEFAULT GETDATE()
    );
END
GO

-- ========================================
-- 5. ตาราง product_sizes (สต็อกแยกตามขนาด)
-- ========================================
IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='product_sizes' AND xtype='U')
BEGIN
    CREATE TABLE [product_sizes] (
        [id] INT IDENTITY(1,1) PRIMARY KEY,
        [product_id] INT NOT NULL,
        [size_id] INT NOT NULL,
        [stock_quantity] INT NOT NULL DEFAULT 0,
        [created_at] DATETIME2 DEFAULT GETDATE(),
        [updated_at] DATETIME2 DEFAULT GETDATE(),
        FOREIGN KEY ([product_id]) REFERENCES [product]([id]) ON DELETE CASCADE,
        FOREIGN KEY ([size_id]) REFERENCES [sizes]([id]) ON DELETE CASCADE,
        CONSTRAINT [UQ_product_sizes] UNIQUE ([product_id], [size_id])
    );
END
GO

-- ========================================
-- 6. ตาราง cart_items (สินค้าในตะกร้า)
-- ========================================
IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='cart_items' AND xtype='U')
BEGIN
    CREATE TABLE [cart_items] (
        [cart_id] INT IDENTITY(1,1) PRIMARY KEY,
        [user_id] INT NOT NULL,
        [product_id] INT NOT NULL,
        [quantity] INT NOT NULL DEFAULT 1,
        [size_id] INT DEFAULT NULL,
        [added_at] DATETIME2 DEFAULT GETDATE(),
        FOREIGN KEY ([user_id]) REFERENCES [users]([user_id]) ON DELETE CASCADE,
        FOREIGN KEY ([product_id]) REFERENCES [product]([id]) ON DELETE CASCADE,
        FOREIGN KEY ([size_id]) REFERENCES [sizes]([id]) ON DELETE CASCADE
    );
END
GO

-- ========================================
-- 7. ตาราง orders (คำสั่งซื้อ)
-- ========================================
IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='orders' AND xtype='U')
BEGIN
    CREATE TABLE [orders] (
        [id] INT IDENTITY(1,1) PRIMARY KEY,
        [order_id] NVARCHAR(50) UNIQUE NOT NULL,
        [user_id] INT NOT NULL,
        [total_amount] DECIMAL(10,2) NOT NULL,
        [payment_method] NVARCHAR(50) NOT NULL,
        [shipping_address] NTEXT NOT NULL,
        [phone_number] NVARCHAR(20),
        [notes] NTEXT,
        [slip_image] NTEXT DEFAULT NULL,
        [status] NVARCHAR(20) DEFAULT 'pending' CHECK ([status] IN ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled')),
        [created_at] DATETIME2 DEFAULT GETDATE(),
        [updated_at] DATETIME2 DEFAULT GETDATE(),
        FOREIGN KEY ([user_id]) REFERENCES [users]([user_id]) ON DELETE CASCADE
    );
END
GO

-- ========================================
-- 8. ตาราง order_items (รายการสินค้าในคำสั่งซื้อ)
-- ========================================
IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='order_items' AND xtype='U')
BEGIN
    CREATE TABLE [order_items] (
        [id] INT IDENTITY(1,1) PRIMARY KEY,
        [order_id] INT NOT NULL,
        [product_id] INT NOT NULL,
        [product_name] NVARCHAR(255) NOT NULL,
        [quantity] INT NOT NULL,
        [price] DECIMAL(10,2) NOT NULL,
        [subtotal] DECIMAL(10,2) NOT NULL,
        [size_id] INT DEFAULT NULL,
        [size_name] NVARCHAR(50) DEFAULT NULL,
        [created_at] DATETIME2 DEFAULT GETDATE(),
        FOREIGN KEY ([order_id]) REFERENCES [orders]([id]) ON DELETE CASCADE,
        FOREIGN KEY ([product_id]) REFERENCES [product]([id]) ON DELETE CASCADE,
        FOREIGN KEY ([size_id]) REFERENCES [sizes]([id]) ON DELETE SET NULL
    );
END
GO

-- ========================================
-- เพิ่มข้อมูลเริ่มต้น
-- ========================================

-- เพิ่มขนาดรองเท้าพื้นฐาน
IF NOT EXISTS (SELECT * FROM [sizes] WHERE [name] = '36')
BEGIN
    INSERT INTO [sizes] ([name]) VALUES 
    ('36'), ('37'), ('38'), ('39'), ('40'), ('41'), ('42'), ('43'), ('44'), ('45'),
    ('XS'), ('S'), ('M'), ('L'), ('XL'), ('XXL');
END
GO

-- เพิ่มผู้ใช้ admin เริ่มต้น
IF NOT EXISTS (SELECT * FROM [users] WHERE [username] = 'admin')
BEGIN
    INSERT INTO [users] ([username], [email], [password], [role]) VALUES 
    ('admin', 'admin@velin.com', '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'admin');
END
GO

-- เพิ่มผู้ใช้ (role = user)
IF NOT EXISTS (SELECT * FROM [users] WHERE [username] = 'david_miller')
BEGIN
    INSERT INTO [users] ([username], [email], [password], [role]) VALUES 
    ('david_miller', 'david.miller@velin.com', 'david123456', 'user'),
    ('lisa_garcia', 'lisa.garcia@velin.com', 'lisa789012', 'user'),
    ('robert_taylor', 'robert.taylor@velin.com', 'robert345678', 'user');
END
GO

-- เพิ่มข้อมูลที่อยู่สำหรับ user ทั้ง 3 คน
IF NOT EXISTS (SELECT * FROM [user_addresses] WHERE [full_name] = 'David Miller')
BEGIN
    INSERT INTO [user_addresses] ([user_id], [full_name], [phone_number], [province], [district], [subdistrict], [postal_code], [house_number], [address_line], [is_default], [address_label]) VALUES 
    ((SELECT [user_id] FROM [users] WHERE [username] = 'david_miller'), 'David Miller', '081-111-1111', 'กรุงเทพมหานคร', 'เขตวัฒนา', 'แขวงคลองตัน', '10110', '123/45', '123 ถนนสุขุมวิท แขวงคลองตัน เขตวัฒนา กรุงเทพมหานคร 10110', 1, 'home'),
    ((SELECT [user_id] FROM [users] WHERE [username] = 'lisa_garcia'), 'Lisa Garcia', '082-222-2222', 'กรุงเทพมหานคร', 'เขตห้วยขวาง', 'แขวงห้วยขวาง', '10310', '456/78', '456 ถนนรัชดาภิเษก แขวงห้วยขวาง เขตห้วยขวาง กรุงเทพมหานคร 10310', 1, 'home'),
    ((SELECT [user_id] FROM [users] WHERE [username] = 'robert_taylor'), 'Robert Taylor', '083-333-3333', 'กรุงเทพมหานคร', 'เขตจตุจักร', 'แขวงลาดยาว', '10900', '789/12', '789 ถนนพหลโยธิน แขวงลาดยาว เขตจตุจักร กรุงเทพมหานคร 10900', 1, 'home');
END
GO

-- เพิ่มสินค้าตัวอย่างสำหรับร้าน VELIN (รองเท้าล้วนๆ)
IF NOT EXISTS (SELECT * FROM [product] WHERE [name] = 'New Balance 530 White Silver')
BEGIN
    INSERT INTO [product] ([name], [price], [category], [brand], [location], [productCode], [total_stock], [description]) VALUES 
    -- รองเท้าจากรูปที่แสดง
    ('New Balance 530 White Silver', 3200.00, 'รองเท้า', 'New Balance', 'ชั้นวาง A1', 'NB530-WS-001', 0, 'รองเท้าผ้าใบสีขาวพร้อมลายเงิน'),
    ('Air Jordan 4 Yellow Thunder', 4500.00, 'รองเท้า', 'Jordan', 'ชั้นวาง B2', 'AJ4-YT-002', 0, 'รองเท้าผ้าใบสีเหลืองพร้อมลายเทา'),
    ('Puma Blue Suede Classic', 2800.00, 'รองเท้า', 'Puma', 'ชั้นวาง C3', 'PUM-BSC-003', 0, 'รองเท้าผ้าใบสีน้ำเงินพร้อมลายขาว'),
    ('Air Jordan 4 University Blue', 4200.00, 'รองเท้า', 'Jordan', 'ชั้นวาง B1', 'AJ4-UB-004', 0, 'รองเท้าผ้าใบสีฟ้าพร้อมลายเทา'),
    ('Adidas Samba White Gum', 2500.00, 'รองเท้า', 'Adidas', 'ชั้นวาง D1', 'ADS-WG-005', 0, 'รองเท้าผ้าใบสีขาวพร้อมพื้นยางสีน้ำตาล'),
    ('New Balance 990v5 Grey', 3800.00, 'รองเท้า', 'New Balance', 'ชั้นวาง A2', 'NB990-G-006', 0, 'รองเท้าวิ่งสีเทาพร้อมเทคโนโลยี ENCAP'),
    ('Air Jordan 1 Low Bred', 3500.00, 'รองเท้า', 'Jordan', 'ชั้นวาง B3', 'AJ1-BR-007', 0, 'รองเท้าผ้าใบสีดำ-ขาว-แดง');
END
GO

-- เพิ่มสต็อกสินค้าตัวอย่าง (รองเท้าทั้งหมด)
IF NOT EXISTS (SELECT * FROM [product_sizes] WHERE [product_id] = 1)
BEGIN
    INSERT INTO [product_sizes] ([product_id], [size_id], [stock_quantity]) VALUES 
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
END
GO

-- อัปเดต total_stock และ available_sizes
UPDATE [product] 
SET [total_stock] = ISNULL((
    SELECT SUM([stock_quantity]) 
    FROM [product_sizes] 
    WHERE [product_sizes].[product_id] = [product].[id]
), 0),
[available_sizes] = ISNULL((
    SELECT STRING_AGG([s].[name], ',') WITHIN GROUP (ORDER BY [s].[name])
    FROM [product_sizes] [ps]
    JOIN [sizes] [s] ON [ps].[size_id] = [s].[id]
    WHERE [ps].[product_id] = [product].[id] AND [ps].[stock_quantity] > 0
), '');
GO

-- ========================================
-- สร้าง Indexes เพื่อเพิ่มประสิทธิภาพ
-- ========================================
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'idx_users_username' AND object_id = OBJECT_ID('[dbo].[users]'))
    CREATE NONCLUSTERED INDEX [idx_users_username] ON [dbo].[users]([username]);
GO

IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'idx_users_email' AND object_id = OBJECT_ID('[dbo].[users]'))
    CREATE NONCLUSTERED INDEX [idx_users_email] ON [dbo].[users]([email]);
GO

IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'idx_product_name' AND object_id = OBJECT_ID('[dbo].[product]'))
    CREATE NONCLUSTERED INDEX [idx_product_name] ON [dbo].[product]([name]);
GO

IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'idx_product_brand' AND object_id = OBJECT_ID('[dbo].[product]'))
    CREATE NONCLUSTERED INDEX [idx_product_brand] ON [dbo].[product]([brand]);
GO

IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'idx_product_category' AND object_id = OBJECT_ID('[dbo].[product]'))
    CREATE NONCLUSTERED INDEX [idx_product_category] ON [dbo].[product]([category]);
GO

IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'idx_orders_user_id' AND object_id = OBJECT_ID('[dbo].[orders]'))
    CREATE NONCLUSTERED INDEX [idx_orders_user_id] ON [dbo].[orders]([user_id]);
GO

IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'idx_orders_status' AND object_id = OBJECT_ID('[dbo].[orders]'))
    CREATE NONCLUSTERED INDEX [idx_orders_status] ON [dbo].[orders]([status]);
GO

IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'idx_order_items_order_id' AND object_id = OBJECT_ID('[dbo].[order_items]'))
    CREATE NONCLUSTERED INDEX [idx_order_items_order_id] ON [dbo].[order_items]([order_id]);
GO

IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'idx_order_items_product_id' AND object_id = OBJECT_ID('[dbo].[order_items]'))
    CREATE NONCLUSTERED INDEX [idx_order_items_product_id] ON [dbo].[order_items]([product_id]);
GO

IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'idx_cart_items_user_id' AND object_id = OBJECT_ID('[dbo].[cart_items]'))
    CREATE NONCLUSTERED INDEX [idx_cart_items_user_id] ON [dbo].[cart_items]([user_id]);
GO

IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'idx_product_sizes_product_id' AND object_id = OBJECT_ID('[dbo].[product_sizes]'))
    CREATE NONCLUSTERED INDEX [idx_product_sizes_product_id] ON [dbo].[product_sizes]([product_id]);
GO

IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'idx_product_sizes_size_id' AND object_id = OBJECT_ID('[dbo].[product_sizes]'))
    CREATE NONCLUSTERED INDEX [idx_product_sizes_size_id] ON [dbo].[product_sizes]([size_id]);
GO

-- ========================================
-- แสดงผลลัพธ์
-- ========================================
SELECT 'Database VELIN created successfully!' as message;

SELECT 'Users:' as info;
SELECT [user_id], [username], [email], [role] FROM [users];
GO

SELECT 'User Addresses:' as info;
SELECT [address_id], [user_id], [full_name], [phone_number], [province], [district] FROM [user_addresses];
GO

SELECT 'Products with Product Code:' as info;
SELECT [id], [name], [productCode], [brand], [price] FROM [product];
GO

SELECT 'Tables created:' as info;
SELECT TABLE_NAME as table_name FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_CATALOG = 'VELIN' ORDER BY TABLE_NAME;
GO

-- ========================================
-- สร้าง Views (อย่างน้อย 2 Views)
-- ========================================

-- View 1: ดูรายการสั่งซื้อพร้อมข้อมูลผู้ใช้และสถานะ
IF EXISTS (SELECT * FROM sys.views WHERE name = 'vw_order_details')
    DROP VIEW [vw_order_details];
GO

CREATE VIEW [vw_order_details] AS
SELECT 
    o.[id],
    o.[order_id],
    o.[created_at] AS order_date,
    u.[username],
    u.[email],
    u.[phone] AS user_phone,
    o.[total_amount],
    o.[payment_method],
    o.[status],
    o.[shipping_address],
    o.[phone_number] AS shipping_phone,
    (SELECT COUNT(*) FROM [order_items] oi WHERE oi.[order_id] = o.[id]) AS total_items,
    o.[updated_at]
FROM [orders] o
INNER JOIN [users] u ON o.[user_id] = u.[user_id];
GO

-- View 2: ดูสินค้าพร้อมข้อมูลสต็อกและขนาดที่เหลือ
IF EXISTS (SELECT * FROM sys.views WHERE name = 'vw_product_stock')
    DROP VIEW [vw_product_stock];
GO

CREATE VIEW [vw_product_stock] AS
SELECT 
    p.[id],
    p.[name],
    p.[productCode],
    p.[brand],
    p.[category],
    p.[price],
    p.[total_stock],
    p.[available_sizes],
    p.[status],
    p.[location],
    ISNULL(
        STRING_AGG(
            CAST(s.[name] AS NVARCHAR(50)) + ' (' + CAST(ps.[stock_quantity] AS NVARCHAR(10)) + ')',
            ', '
        ) WITHIN GROUP (ORDER BY s.[name]),
        'ไม่มีสต็อก'
    ) AS size_stock_details
FROM [product] p
LEFT JOIN [product_sizes] ps ON p.[id] = ps.[product_id] AND ps.[stock_quantity] > 0
LEFT JOIN [sizes] s ON ps.[size_id] = s.[id]
GROUP BY 
    p.[id], p.[name], p.[productCode], p.[brand], p.[category], 
    p.[price], p.[total_stock], p.[available_sizes], p.[status], p.[location];
GO

-- ========================================
-- สร้าง Functions (อย่างน้อย 2 Functions)
-- ========================================

-- Function 1: คำนวณราคารวมของคำสั่งซื้อ
IF EXISTS (SELECT * FROM sys.objects WHERE type = 'FN' AND name = 'fn_calculate_order_total')
    DROP FUNCTION [fn_calculate_order_total];
GO

CREATE FUNCTION [fn_calculate_order_total](@OrderID INT)
RETURNS DECIMAL(10,2)
AS
BEGIN
    DECLARE @Total DECIMAL(10,2);
    SELECT @Total = ISNULL(SUM([subtotal]), 0)
    FROM [order_items]
    WHERE [order_id] = @OrderID;
    RETURN @Total;
END;
GO

-- Function 2: ตรวจสอบจำนวนสต็อกที่เหลือตามสินค้าและขนาด
IF EXISTS (SELECT * FROM sys.objects WHERE type = 'FN' AND name = 'fn_check_stock')
    DROP FUNCTION [fn_check_stock];
GO

CREATE FUNCTION [fn_check_stock](@ProductID INT, @SizeID INT)
RETURNS INT
AS
BEGIN
    DECLARE @StockQty INT;
    SELECT @StockQty = ISNULL([stock_quantity], 0)
    FROM [product_sizes]
    WHERE [product_id] = @ProductID AND [size_id] = @SizeID;
    RETURN @StockQty;
END;
GO

-- ========================================
-- สร้าง Stored Procedures (อย่างน้อย 2 Stored Procedures)
-- ========================================

-- Stored Procedure 1: สร้างคำสั่งซื้อใหม่พร้อมรายการสินค้า
IF EXISTS (SELECT * FROM sys.objects WHERE type = 'P' AND name = 'sp_create_order')
    DROP PROCEDURE [sp_create_order];
GO

CREATE PROCEDURE [sp_create_order]
    @UserID INT,
    @ShippingAddress NTEXT,
    @PhoneNumber NVARCHAR(20),
    @PaymentMethod NVARCHAR(50),
    @Notes NTEXT = NULL,
    @OrderID NVARCHAR(50) OUTPUT,
    @OrderTableID INT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    
    DECLARE @OrderNum INT;
    DECLARE @TotalAmount DECIMAL(10,2) = 0;
    DECLARE @NewOrderID NVARCHAR(50);
    
    -- สร้าง Order ID
    DECLARE @TodayDate NVARCHAR(8) = FORMAT(GETDATE(), 'yyyyMMdd');
    DECLARE @TodayPattern NVARCHAR(20) = 'VELIN-' + @TodayDate + '-%';
    
    SELECT @OrderNum = ISNULL(MAX(CAST(RIGHT([order_id], 3) AS INT)), 0) + 1
    FROM [orders]
    WHERE [order_id] LIKE @TodayPattern;
    
    SET @NewOrderID = 'VELIN-' + @TodayDate + '-' + FORMAT(@OrderNum, '000');
    
    -- ตรวจสอบว่ามีสินค้าในตะกร้าหรือไม่
    IF NOT EXISTS (SELECT 1 FROM [cart_items] WHERE [user_id] = @UserID)
    BEGIN
        SET @OrderID = NULL;
        SET @OrderTableID = NULL;
        RAISERROR('ตะกร้าสินค้าว่างเปล่า ไม่สามารถสร้างคำสั่งซื้อได้', 16, 1);
        RETURN;
    END;
    
    -- คำนวณราคารวมจากตะกร้า
    SELECT @TotalAmount = ISNULL(SUM(p.[price] * ci.[quantity]), 0)
    FROM [cart_items] ci
    INNER JOIN [product] p ON ci.[product_id] = p.[id]
    WHERE ci.[user_id] = @UserID;
    
    -- สร้างคำสั่งซื้อ
    INSERT INTO [orders] ([order_id], [user_id], [total_amount], [payment_method], [shipping_address], [phone_number], [notes], [status])
    VALUES (@NewOrderID, @UserID, @TotalAmount, @PaymentMethod, @ShippingAddress, @PhoneNumber, @Notes, 'pending');
    
    SET @OrderTableID = SCOPE_IDENTITY();
    
    -- คัดลอกรายการจากตะกร้าไปยัง order_items
    INSERT INTO [order_items] ([order_id], [product_id], [product_name], [quantity], [price], [subtotal], [size_id], [size_name])
    SELECT 
        @OrderTableID,
        ci.[product_id],
        p.[name],
        ci.[quantity],
        p.[price],
        p.[price] * ci.[quantity],
        ci.[size_id],
        s.[name]
    FROM [cart_items] ci
    INNER JOIN [product] p ON ci.[product_id] = p.[id]
    LEFT JOIN [sizes] s ON ci.[size_id] = s.[id]
    WHERE ci.[user_id] = @UserID;
    
    -- ลบรายการในตะกร้าหลังจากสั่งซื้อแล้ว
    DELETE FROM [cart_items] WHERE [user_id] = @UserID;
    
    SET @OrderID = @NewOrderID;
END;
GO

-- Stored Procedure 2: อัปเดตสต็อกสินค้าและยอดรวม
IF EXISTS (SELECT * FROM sys.objects WHERE type = 'P' AND name = 'sp_update_product_stock')
    DROP PROCEDURE [sp_update_product_stock];
GO

CREATE PROCEDURE [sp_update_product_stock]
    @ProductID INT,
    @SizeID INT,
    @Quantity INT,  -- จำนวนที่จะเพิ่ม (ใช้ค่าบวก) หรือลด (ใช้ค่าลบ)
    @Success BIT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET @Success = 0;
    
    DECLARE @CurrentStock INT;
    DECLARE @NewStock INT;
    DECLARE @RecordExists BIT = 0;
    
    -- ตรวจสอบว่ามีสต็อกอยู่หรือไม่
    SELECT @CurrentStock = [stock_quantity],
           @RecordExists = 1
    FROM [product_sizes]
    WHERE [product_id] = @ProductID AND [size_id] = @SizeID;
    
    -- ถ้ายังไม่มีสต็อก ให้สร้างใหม่ (ต้องตรวจสอบว่า quantity >= 0)
    IF @RecordExists = 0
    BEGIN
        IF @Quantity >= 0
        BEGIN
            INSERT INTO [product_sizes] ([product_id], [size_id], [stock_quantity])
            VALUES (@ProductID, @SizeID, @Quantity);
            SET @Success = 1;
        END
    END
    ELSE
    BEGIN
        SET @NewStock = @CurrentStock + @Quantity;
        
        -- ตรวจสอบว่าไม่ให้สต็อกเป็นค่าลบ
        IF @NewStock >= 0
        BEGIN
            UPDATE [product_sizes]
            SET [stock_quantity] = @NewStock,
                [updated_at] = GETDATE()
            WHERE [product_id] = @ProductID AND [size_id] = @SizeID;
            SET @Success = 1;
        END
    END
    
    -- อัปเดต total_stock และ available_sizes ในตาราง product
    IF @Success = 1
    BEGIN
        UPDATE [product]
        SET [total_stock] = ISNULL((
            SELECT SUM([stock_quantity])
            FROM [product_sizes]
            WHERE [product_id] = @ProductID
        ), 0),
        [available_sizes] = ISNULL((
            SELECT STRING_AGG([s].[name], ',') WITHIN GROUP (ORDER BY [s].[name])
            FROM [product_sizes] [ps]
            JOIN [sizes] [s] ON [ps].[size_id] = [s].[id]
            WHERE [ps].[product_id] = @ProductID AND [ps].[stock_quantity] > 0
        ), ''),
        [updated_at] = GETDATE()
        WHERE [id] = @ProductID;
    END
END;
GO

-- ========================================
-- สร้าง Triggers (อย่างน้อย 2 Triggers)
-- ========================================

-- Trigger 1: อัปเดต total_stock และ available_sizes อัตโนมัติเมื่อมีการเปลี่ยนแปลง stock_quantity
IF EXISTS (SELECT * FROM sys.triggers WHERE name = 'trg_update_product_stock')
    DROP TRIGGER [trg_update_product_stock];
GO

CREATE TRIGGER [trg_update_product_stock]
ON [product_sizes]
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    
    -- อัปเดต total_stock และ available_sizes ในตาราง product สำหรับสินค้าที่มีการเปลี่ยนแปลง
    UPDATE [product]
    SET [total_stock] = ISNULL((
        SELECT SUM([stock_quantity])
        FROM [product_sizes]
        WHERE [product_id] = [product].[id]
    ), 0),
    [available_sizes] = ISNULL((
        SELECT STRING_AGG([s].[name], ',') WITHIN GROUP (ORDER BY [s].[name])
        FROM [product_sizes] [ps]
        JOIN [sizes] [s] ON [ps].[size_id] = [s].[id]
        WHERE [ps].[product_id] = [product].[id] AND [ps].[stock_quantity] > 0
    ), ''),
    [updated_at] = GETDATE()
    WHERE [id] IN (
        SELECT DISTINCT [product_id] FROM inserted WHERE [product_id] IS NOT NULL
        UNION
        SELECT DISTINCT [product_id] FROM deleted WHERE [product_id] IS NOT NULL
    );
END;
GO

-- Trigger 2: อัปเดต updated_at อัตโนมัติเมื่อมีการแก้ไขข้อมูลในตาราง users, orders, product
IF EXISTS (SELECT * FROM sys.triggers WHERE name = 'trg_update_timestamp_users')
    DROP TRIGGER [trg_update_timestamp_users];
GO

CREATE TRIGGER [trg_update_timestamp_users]
ON [users]
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE [users]
    SET [updated_at] = GETDATE()
    WHERE [user_id] IN (SELECT [user_id] FROM inserted);
END;
GO

IF EXISTS (SELECT * FROM sys.triggers WHERE name = 'trg_update_timestamp_orders')
    DROP TRIGGER [trg_update_timestamp_orders];
GO

CREATE TRIGGER [trg_update_timestamp_orders]
ON [orders]
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE [orders]
    SET [updated_at] = GETDATE()
    WHERE [id] IN (SELECT [id] FROM inserted);
END;
GO

IF EXISTS (SELECT * FROM sys.triggers WHERE name = 'trg_update_timestamp_product')
    DROP TRIGGER [trg_update_timestamp_product];
GO

CREATE TRIGGER [trg_update_timestamp_product]
ON [product]
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE [product]
    SET [updated_at] = GETDATE()
    WHERE [id] IN (SELECT [id] FROM inserted);
END;
GO

-- ========================================
-- แสดงผลลัพธ์เพิ่มเติม
-- ========================================
SELECT 'Views created:' as info;
SELECT TABLE_NAME as view_name 
FROM INFORMATION_SCHEMA.VIEWS 
WHERE TABLE_CATALOG = 'VELIN';
GO

SELECT 'Functions created:' as info;
SELECT 
    ROUTINE_NAME as function_name,
    ROUTINE_TYPE
FROM INFORMATION_SCHEMA.ROUTINES
WHERE ROUTINE_CATALOG = 'VELIN' 
    AND ROUTINE_TYPE = 'FUNCTION'
ORDER BY ROUTINE_NAME;
GO

SELECT 'Stored Procedures created:' as info;
SELECT 
    ROUTINE_NAME as procedure_name
FROM INFORMATION_SCHEMA.ROUTINES
WHERE ROUTINE_CATALOG = 'VELIN' 
    AND ROUTINE_TYPE = 'PROCEDURE'
ORDER BY ROUTINE_NAME;
GO

SELECT 'Triggers created:' as info;
SELECT 
    t.name as trigger_name,
    OBJECT_NAME(t.parent_id) as table_name
FROM sys.triggers t
INNER JOIN sys.objects o ON t.parent_id = o.object_id
WHERE o.type = 'U'
    AND EXISTS (
        SELECT 1 
        FROM sys.databases d
        WHERE d.name = 'VELIN'
    )
ORDER BY table_name, trigger_name;
GO
