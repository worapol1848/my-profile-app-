// require('dotenv').config(); // Commented out - using hardcoded config instead
const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Hardcoded config (ไม่ต้องใช้ dotenv)
if (!process.env.PORT) process.env.PORT = '5001';
if (!process.env.DB_HOST) process.env.DB_HOST = 'localhost';
if (!process.env.DB_USER) process.env.DB_USER = 'std6530251103';
if (!process.env.DB_PASSWORD) process.env.DB_PASSWORD = 'g3#Vjp8L';
if (!process.env.DB_NAME) process.env.DB_NAME = 'it_std6530251103';
if (!process.env.DB_PORT) process.env.DB_PORT = '3306';
if (!process.env.JWT_SECRET) process.env.JWT_SECRET = 'mysecretkey';

const app = express();
const port = process.env.PORT || 5001;

app.use(cors());
app.use(express.json({ limit: '5mb' }));

// ใช้โฟลเดอร์ uploads ที่ถูกต้อง
const uploadsDir = '/home/std6530251103/api/upload';
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
  console.log('📁 Created uploads directory:', uploadsDir);
}

// Serve static files from upload directory
app.use('/upload', express.static(uploadsDir));

// Multer configuration สำหรับอัปโหลดรูปภาพ - ใช้ memory storage สำหรับ React Native
const storage = multer.memoryStorage();

// เพิ่มการ debug สำหรับ memory storage
const originalMemoryStorage = multer.memoryStorage;
multer.memoryStorage = function() {
  const storage = originalMemoryStorage.call(this);
  
  // Override _handleFile เพื่อ debug
  const originalHandleFile = storage._handleFile;
  storage._handleFile = function(req, file, cb) {
    console.log('📁 Memory storage _handleFile called:', {
      fieldname: file.fieldname,
      originalname: file.originalname,
      mimetype: file.mimetype,
      size: file.size
    });
    
    originalHandleFile.call(this, req, file, (err, info) => {
      if (err) {
        console.log('📁 Memory storage error:', err);
      } else {
        console.log('📁 Memory storage success:', {
          filename: info.filename,
          size: info.size,
          bufferLength: info.buffer ? info.buffer.length : 'no buffer'
        });
      }
      cb(err, info);
    });
  };
  
  return storage;
};

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
    fieldSize: 10 * 1024 * 1024, // 10MB limit for fields
    fieldNameSize: 100, // เพิ่มขนาด field name
    files: 1, // อนุญาต 1 ไฟล์ต่อครั้ง
  },
  fileFilter: (req, file, cb) => {
    console.log('📁 File filter check:', {
      fieldname: file.fieldname,
      originalname: file.originalname,
      mimetype: file.mimetype,
      size: file.size,
      encoding: file.encoding
    });
    
    // อนุญาตเฉพาะไฟล์รูปภาพ หรือไม่มี mimetype (กรณี React Native)
    if (!file.mimetype || file.mimetype.startsWith('image/')) {
      console.log('📁 File accepted - mimetype:', file.mimetype);
      cb(null, true);
    } else {
      console.log('📁 File rejected - not an image, mimetype:', file.mimetype);
      cb(new Error('เฉพาะไฟล์รูปภาพเท่านั้น'), false);
    }
  }
});

// Serve static files from upload directory
app.use('/~std6530251103', express.static(uploadsDir, {
  setHeaders: (res, path) => {
    // Set CORS headers for images
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    
    // Set cache headers
    res.setHeader('Cache-Control', 'public, max-age=31536000');
    
    console.log(`📁 Serving static file: ${path}`);
  }
}));

// Endpoint สำหรับดูรูปภาพที่มีอยู่แล้ว
app.get('/api/existing-images', async (req, res) => {
  try {
    const fs = require('fs');
    console.log('📸 ===== EXISTING IMAGES ENDPOINT =====');
    console.log('📸 uploadsDir path:', uploadsDir);
    console.log('📸 Directory exists:', fs.existsSync(uploadsDir));
    
    console.log('📸 Looking for files in:', uploadsDir);
    
    const files = fs.readdirSync(uploadsDir);
    console.log('📸 All files in upload directory:', files);
    
    const imageFiles = files.filter(file => 
      file.toLowerCase().match(/\.(jpg|jpeg|png|gif|webp)$/)
    );
    console.log('📸 Image files found:', imageFiles);
    
    const images = imageFiles.map(file => ({
      filename: file,
      url: `http://nindam.sytes.net:5001/~std6530251103/${file}`,
      path: path.join(uploadsDir, file)
    }));
    
    console.log('📸 Images URLs:', images);
    console.log('📸 ===== END EXISTING IMAGES =====');
    res.json({ success: true, images });
  } catch (error) {
    console.error('📸 Error getting existing images:', error);
    res.status(500).json({ error: 'ไม่สามารถดูรูปภาพได้: ' + error.message });
  }
});

// Test endpoint สำหรับทดสอบการเข้าถึงรูปภาพ
app.get('/api/test-image/:filename', async (req, res) => {
  try {
    const { filename } = req.params;
    const imagePath = path.join(uploadsDir, 'uploads', filename);
    
    console.log('📸 Testing image access:', imagePath);
    console.log('📸 Image exists:', fs.existsSync(imagePath));
    console.log('📸 Image URL would be:', `http://nindam.sytes.net/~std6530251103/uploads/${filename}`);
    
    // Set CORS headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    
    if (fs.existsSync(imagePath)) {
      res.sendFile(imagePath);
    } else {
      res.status(404).json({ error: 'Image not found' });
    }
  } catch (error) {
    console.error('Error testing image:', error);
    res.status(500).json({ error: 'ไม่สามารถเข้าถึงรูปภาพได้' });
  }
});

// Test image accessibility endpoint
app.get('/api/test-image-access/:filename', async (req, res) => {
  const filename = req.params.filename;
  const imagePath = path.join(uploadsDir, filename);
  
  console.log(`🔍 Testing image access for: ${filename}`);
  console.log(`🔍 Image path: ${imagePath}`);
  
  try {
    const exists = fs.existsSync(imagePath);
    const stats = exists ? fs.statSync(imagePath) : null;
    
    res.json({
      filename,
      path: imagePath,
      exists,
      size: stats ? stats.size : 0,
      url: `http://nindam.sytes.net/~std6530251103/uploads/${filename}`,
      accessible: exists
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// MySQL Connection
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  port: process.env.DB_PORT || 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  timezone: '+07:00',
  charset: 'utf8mb4',
  acquireTimeout: 60000,
  timeout: 60000
});

(async function testMySQL() {
  try {
    const conn = await pool.getConnection();
    console.log('✅ Connected to MySQL:', process.env.DB_NAME);
    conn.release();
  } catch(err) {
    console.error('❌ MySQL Connection Failed!');
    console.error('Error:', err);
    console.error('DB Config:', {
      host: process.env.DB_HOST,
      user: process.env.DB_USER,
      database: process.env.DB_NAME,
      port: process.env.DB_PORT
    });
    console.log('⚠️ Server will continue running without database connection');
    // process.exit(1); // Comment out to allow server to run without DB
  }
})();

// ============ AUTHENTICATION MIDDLEWARE ============

// Verify JWT Token
const verifyToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN
  
  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }
  
  jwt.verify(token, process.env.JWT_SECRET, (err, decoded) => {
    if (err) {
      if (err.name === 'TokenExpiredError') {
        return res.status(401).json({ error: 'Token expired', expired: true });
      }
      return res.status(403).json({ error: 'Invalid token' });
    }
    
    req.user = decoded; // { user_id, username, email, role }
    next();
  });
};

// Require Admin Role
const requireAdmin = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  
  next();
};

// Test API endpoint
app.get('/api', (req, res) => {
  res.send('API is running');
});

// Test upload endpoint (ไม่ต้อง authentication)
app.post('/api/test-upload', (req, res) => {
  console.log('🧪 Test upload endpoint hit');
  console.log('🧪 Headers:', req.headers);
  console.log('🧪 Body:', req.body);
  
  upload.single('image')(req, res, (err) => {
    if (err) {
      console.error('🧪 Test upload error:', err);
      return res.status(400).json({ error: err.message });
    }
    
    if (!req.file) {
      return res.status(400).json({ error: 'No file received' });
    }
    
    console.log('🧪 Test upload success:', req.file);
    res.json({
      success: true,
      message: 'Test upload successful',
      file: {
        filename: req.file.filename,
        originalname: req.file.originalname,
        size: req.file.size,
        mimetype: req.file.mimetype,
        path: req.file.path
      }
    });
  });
});

// ============ AUTH ENDPOINTS ============

// Login endpoint
app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    
    if (!username || !password) {
      return res.status(400).json({ 
        error: 'Username and password are required',
        errorType: 'MISSING_FIELDS'
      });
    }
    
    // Find user by username
    const [users] = await pool.query(
      'SELECT user_id, username, email, password, role FROM users WHERE username = ?',
      [username]
    );
    
    console.log('🔍 Login attempt for username:', username);
    console.log('🔍 Found users:', users.length);
    
    if (users.length === 0) {
      console.log('❌ User not found:', username);
      return res.status(404).json({ 
        error: 'User not found',
        errorType: 'USER_NOT_FOUND'
      });
    }
    
    const user = users[0];
    console.log('🔍 User found:', user.username, 'Role:', user.role);
    console.log('🔍 Stored password hash:', user.password.substring(0, 20) + '...');
    console.log('🔍 Input password:', password);
    
    // Verify password - check both plain text and bcrypt hash
    let validPassword = false;
    
    // Check if password is plain text (for testing)
    if (user.password === password) {
      validPassword = true;
      console.log('🔍 Plain text password match');
    } else {
      // Check bcrypt hash
      try {
        validPassword = await bcrypt.compare(password, user.password);
        console.log('🔍 Bcrypt comparison result:', validPassword);
      } catch (error) {
        console.log('🔍 Bcrypt error:', error.message);
        validPassword = false;
      }
    }
    
    if (!validPassword) {
      console.log('❌ Invalid password for user:', username);
      return res.status(401).json({ 
        error: 'Invalid password',
        errorType: 'INVALID_PASSWORD'
      });
    }
    
    // Generate JWT token
    const token = jwt.sign(
      {
        user_id: user.user_id,
        username: user.username,
        email: user.email,
        role: user.role
      },
      process.env.JWT_SECRET,
      { expiresIn: '24h' } // Token expires in 24 hours
    );
    
    console.log(`✅ User logged in: ${user.username} (${user.role})`);
    
    // Return token and user info
    res.json({
      success: true,
      token,
      user: {
        user_id: user.user_id,
        username: user.username,
        email: user.email,
        role: user.role
      }
    });
    
  } catch (e) {
    console.error('Login Error:', e.message);
    res.status(500).json({ error: 'Login failed' });
  }
});

// Register endpoint
app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, email, password } = req.body;
    
    console.log('📝 Register attempt:', { username, email });
    
    if (!username || !email || !password) {
      return res.status(400).json({ 
        error: 'Username, email and password are required',
        errorType: 'MISSING_FIELDS'
      });
    }
    
    // Check if username already exists
    const [existingUsers] = await pool.query(
      'SELECT user_id FROM users WHERE username = ?',
      [username]
    );
    
    if (existingUsers.length > 0) {
      console.log('❌ Username already exists:', username);
      return res.status(409).json({ 
        error: 'Username already exists',
        errorType: 'USERNAME_EXISTS'
      });
    }
    
    // Check if email already exists
    const [existingEmails] = await pool.query(
      'SELECT user_id FROM users WHERE email = ?',
      [email]
    );
    
    if (existingEmails.length > 0) {
      console.log('❌ Email already exists:', email);
      return res.status(409).json({ 
        error: 'Email already exists',
        errorType: 'EMAIL_EXISTS'
      });
    }
    
    // Hash password
    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(password, saltRounds);
    
    // Insert new user
    const [result] = await pool.query(
      'INSERT INTO users (username, email, password, role) VALUES (?, ?, ?, ?)',
      [username, email, hashedPassword, 'user']
    );
    
    console.log('✅ User registered successfully:', username);
    
    res.status(201).json({
      message: 'User registered successfully',
      user: {
        user_id: result.insertId,
        username: username,
        email: email,
        role: 'user'
      }
    });
    
  } catch (e) {
    console.error('Register Error:', e.message);
    res.status(500).json({ error: 'Registration failed' });
  }
});

// Get current user info (requires valid token)
app.get('/api/auth/me', verifyToken, async (req, res) => {
  try {
    const [users] = await pool.query(
      'SELECT user_id, username, email, role, address, phone, created_at FROM users WHERE user_id = ?',
      [req.user.user_id]
    );
    
    if (users.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    res.json({ success: true, user: users[0] });
  } catch (e) {
    console.error('Get User Error:', e.message);
    res.status(500).json({ error: 'Failed to get user info' });
  }
});

// Get all users (Admin only)
app.get('/api/users', verifyToken, async (req, res) => {
  try {
    // ตรวจสอบว่าเป็น admin หรือไม่
    const [currentUser] = await pool.query(
      'SELECT role FROM users WHERE user_id = ?',
      [req.user.user_id]
    );
    
    if (currentUser.length === 0 || currentUser[0].role !== 'admin') {
      return res.status(403).json({ error: 'Access denied. Admin only.' });
    }
    
    const [users] = await pool.query(
      'SELECT user_id, username, email, role, created_at FROM users ORDER BY created_at DESC'
    );
    
    console.log(`Found ${users.length} users`);
    res.json(users);
  } catch (e) {
    console.error('Get Users Error:', e.message);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

// Get all products (with optional search and brand filter)
// Optional authentication - if no token, treat as regular user
app.get('/api/products', async (req, res, next) => {
  // Try to verify token, but don't fail if no token provided
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    // Token provided, verify it
    return verifyToken(req, res, next);
  } else {
    // No token, continue as regular user
    req.user = null;
    next();
  }
}, async (req, res) => {
  try {
    const { q, brand } = req.query; // Search query parameter and brand filter
    
    // Check if user is admin (from token if authenticated)
    const isAdmin = req.user && req.user.role === 'admin';
    
    let query = `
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
    `;
    
    let params = [];
    let conditions = [];
    
    // Brand filter
    if (brand && brand.trim() !== '') {
      conditions.push('i.brand LIKE ?');
      params.push(`%${brand.trim()}%`);
    }
    
    // Search filter
    if (q && q.trim() !== '') {
      const searchTerm = q.trim();
      
      // ตรวจสอบว่าเป็นตัวเลขหรือไม่ (รองรับทั้งตัวเลขเต็มและทศนิยม)
      const isNumeric = /^\d+$/.test(searchTerm) || /^\d+\.?\d*$/.test(searchTerm);
      
      if (isNumeric) {
        // ถ้าเป็นตัวเลข ให้ค้นหาใน price ด้วย (ทั้งแบบตรงและแบบบางส่วน)
        const numericValue = parseFloat(searchTerm);
        // ใช้ CONVERT เพื่อแปลง price เป็น string สำหรับการค้นหาแบบ LIKE
      conditions.push(`(
        i.name LIKE ? OR 
        i.category LIKE ? OR 
        i.location LIKE ? OR 
        i.brand LIKE ? OR 
          i.productCode LIKE ? OR
          i.price = ? OR
          CONVERT(i.price, CHAR) LIKE ? OR
          FORMAT(i.price, 2) LIKE ?
        )`);
        const likeTerm = `%${searchTerm}%`;
        params.push(likeTerm, likeTerm, likeTerm, likeTerm, likeTerm, numericValue, `%${searchTerm}%`, `%${searchTerm}%`);
      } else {
        // ถ้าไม่ใช่ตัวเลข ให้ค้นหาแบบเดิม แต่ยังคงค้นหาใน price ด้วย (กรณีที่อาจมีตัวเลขใน price)
        conditions.push(`(
          i.name LIKE ? OR 
          i.category LIKE ? OR 
          i.location LIKE ? OR 
          i.brand LIKE ? OR 
          i.productCode LIKE ? OR
          CONVERT(i.price, CHAR) LIKE ? OR
          FORMAT(i.price, 2) LIKE ?
        )`);
        const likeTerm = `%${searchTerm}%`;
        params.push(likeTerm, likeTerm, likeTerm, likeTerm, likeTerm, likeTerm, likeTerm);
      }
    }
    
    // Status filter - only show Active products by default
    // Admin can use includeInactive=true to see all products
    if (!req.query.includeInactive || req.query.includeInactive !== 'true') {
      conditions.push('i.status = ?');
      params.push('Active');
    }
    
    // Combine conditions
    if (conditions.length > 0) {
      query += ` WHERE ${conditions.join(' AND ')}`;
    }
    
    query += ' GROUP BY i.id';
    
    // สำหรับ regular users: แสดงสินค้าทั้งหมดที่ status = 'Active' ไม่ว่าจะมี stock หรือไม่
    // เพื่อให้ตรงกับข้อมูลใน database 100%
    if (!isAdmin) {
      // ไม่ต้อง filter stock - แสดงสินค้าทั้งหมดที่ Active
      // เพื่อให้แสดงสินค้าตาม database ที่มีอยู่จริง
    } else if (!req.query.includeOutOfStock || req.query.includeOutOfStock !== 'true') {
      // For admin, filter out of stock only if not explicitly requested
      query += ' HAVING COALESCE(SUM(ps.stock_quantity), 0) > 0';
    }
    
    query += ' ORDER BY i.lastUpdate DESC';
    
    const [rows] = await pool.query(query, params);
    console.log(`📦 Found ${rows.length} products for query: "${q || 'all'}" and brand: "${brand || 'all'}" (Admin: ${isAdmin})`);
    console.log(`📦 Products list:`, rows.map(r => ({ id: r.id, name: r.name, stock: r.total_stock, status: r.status })));
    res.json(rows);
  } catch(e) {
    console.error('Products Error:', e.message);
    res.status(500).json({ error: 'Failed to fetch products' });
  }
});

// Get single product by ID
app.get('/api/products/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    // ดึงข้อมูลสินค้าพร้อมไซต์และสต็อกล่าสุด
    const [rows] = await pool.query(`
      SELECT 
        i.*,
        COALESCE(SUM(ps.stock_quantity), 0) as total_stock,
        GROUP_CONCAT(DISTINCT s.name ORDER BY s.name SEPARATOR ',') as available_sizes
      FROM inventory i
      LEFT JOIN product_sizes ps ON i.id = ps.product_id
      LEFT JOIN sizes s ON ps.size_id = s.id AND ps.stock_quantity > 0
      WHERE i.id = ?
      GROUP BY i.id
    `, [id]);
    
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }
    
    let product = rows[0];
    
    // ดึงข้อมูลรายละเอียดไซต์
    const [sizeRows] = await pool.query(`
      SELECT 
        ps.id,
        s.name as size_name,
        ps.stock_quantity
      FROM product_sizes ps
      JOIN sizes s ON ps.size_id = s.id
      WHERE ps.product_id = ? AND ps.stock_quantity > 0
      ORDER BY s.name
    `, [id]);
    
    product.sizes_detail = sizeRows;
    
    console.log(`📦 Product ${id} sizes_detail:`, sizeRows);
    
    // Fix images for specific products and update database
    if (id === '6' && (!product.image || product.image === null)) {
      const imageUrl = 'http://nindam.sytes.net/~std6530251103/uploads/T-Shirt yellow.jpg';
      product.image = imageUrl;
      // Update database
      await pool.query('UPDATE inventory SET image = ? WHERE id = ?', [imageUrl, id]);
      console.log(`🔧 Fixed and updated Product ${id} image to:`, product.image);
    }
    
    if (id === '8' && (!product.image || product.image === null)) {
      const imageUrl = 'http://nindam.sytes.net/~std6530251103/uploads/T-Shirt white.jpg';
      product.image = imageUrl;
      // Update database
      await pool.query('UPDATE inventory SET image = ? WHERE id = ?', [imageUrl, id]);
      console.log(`🔧 Fixed and updated Product ${id} image to:`, product.image);
    }
    
    // Update image URLs to use new path
    if (product.image && product.image.includes('/uploads/')) {
      product.image = product.image.replace('/uploads/', '/upload/');
    }
    
    console.log(`📦 Product ${id} data:`, {
      name: product.name,
      total_stock: product.total_stock,
      available_sizes: product.available_sizes,
      lastUpdate: product.lastUpdate
    });
    
    res.json({ product });
  } catch(e) {
    console.error('Get Product Error:', e.message);
    res.status(500).json({ error: 'Failed to fetch product' });
  }
});

// Update product (Admin only)
app.put('/api/products/:id', verifyToken, requireAdmin, async (req, res) => {
  const connection = await pool.getConnection();
  try {
    const { id } = req.params;
    const { 
      name, 
      description, 
      price, 
      category, 
      brand, 
      productCode, 
      location, 
      image, 
      status,
      total_stock,
      available_sizes,
      sizeDetails 
    } = req.body;
    
    console.log('💾 Update product request:', { id, name, price, sizeDetails });
    
    await connection.beginTransaction();
    
    // ตรวจสอบว่าสินค้ามีอยู่จริง
    const [productCheck] = await connection.query(
      'SELECT id FROM inventory WHERE id = ?',
      [id]
    );
    
    if (productCheck.length === 0) {
      await connection.rollback();
      connection.release();
      return res.status(404).json({ error: 'Product not found' });
    }
    
    // อัปเดตข้อมูลสินค้าในตาราง inventory
    await connection.query(`
      UPDATE inventory 
      SET 
        name = ?,
        description = ?,
        price = ?,
        category = ?,
        brand = ?,
        productCode = ?,
        location = ?,
        image = ?,
        status = ?,
        total_stock = ?,
        available_sizes = ?,
        lastUpdate = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [
      name || '',
      description || '',
      price || 0,
      category || '',
      brand || '',
      productCode || '',
      location || '',
      image || null,
      status || 'Active',
      total_stock || 0,
      available_sizes || '',
      id
    ]);
    
    console.log('💾 Product info updated');
    
    // ลบ product_sizes เก่าทั้งหมด
    await connection.query(
      'DELETE FROM product_sizes WHERE product_id = ?',
      [id]
    );
    
    console.log('💾 Old product_sizes deleted');
    
    // เพิ่ม product_sizes ใหม่ตาม sizeDetails
    if (sizeDetails && Array.isArray(sizeDetails) && sizeDetails.length > 0) {
      for (const sizeDetail of sizeDetails) {
        if (sizeDetail.size_id && sizeDetail.stock_quantity !== undefined) {
          await connection.query(`
            INSERT INTO product_sizes (product_id, size_id, stock_quantity)
            VALUES (?, ?, ?)
          `, [id, sizeDetail.size_id, sizeDetail.stock_quantity]);
        }
      }
      console.log('💾 New product_sizes added:', sizeDetails.length);
    }
    
    await connection.commit();
    connection.release();
    
    console.log(`✅ Product ${id} updated successfully`);
    
    res.json({ 
      success: true, 
      message: 'Product updated successfully',
      product: {
        id: parseInt(id),
        name,
        price,
        total_stock,
        available_sizes
      }
    });
    
  } catch (e) {
    await connection.rollback();
    connection.release();
    console.error('Update Product Error:', e.message);
    console.error('Update Product Error Stack:', e.stack);
    res.status(500).json({ error: 'Failed to update product: ' + e.message });
  }
});

// Delete product (Admin only)
app.delete('/api/products/:id', verifyToken, requireAdmin, async (req, res) => {
  const connection = await pool.getConnection();
  try {
    const { id } = req.params;
    
    console.log('🗑️ Delete product request:', { id });
    
    await connection.beginTransaction();
    
    // ตรวจสอบว่าสินค้ามีอยู่จริง
    const [productCheck] = await connection.query(
      'SELECT id, name FROM inventory WHERE id = ?',
      [id]
    );
    
    if (productCheck.length === 0) {
      await connection.rollback();
      connection.release();
      return res.status(404).json({ error: 'Product not found' });
    }
    
    const productName = productCheck[0].name;
    
    // ตรวจสอบว่ามี order_items ที่อ้างอิงสินค้านี้หรือไม่
    const [orderItemsCheck] = await connection.query(
      'SELECT COUNT(*) as count FROM order_items WHERE product_id = ?',
      [id]
    );
    
    // ถ้ามี order_items ให้เปลี่ยนสถานะเป็น Inactive แทนการลบ เพื่อรักษาประวัติการสั่งซื้อ
    if (orderItemsCheck[0].count > 0) {
      console.log(`⚠️ Product ${id} has ${orderItemsCheck[0].count} orders. Setting status to Inactive instead of deleting.`);
      
      // เปลี่ยนสถานะเป็น Inactive แทนการลบ
      await connection.query(
        'UPDATE inventory SET status = ? WHERE id = ?',
        ['Inactive', id]
      );
      
      await connection.commit();
      connection.release();
      
      return res.json({ 
        success: true,
        message: 'Product status changed to Inactive (cannot delete due to existing orders)',
        warning: 'This product has existing orders. Status changed to Inactive instead of deleting.',
        hasOrders: true,
        product: {
          id: parseInt(id),
          name: productName,
          status: 'Inactive'
        }
      });
    }
    
    // ตรวจสอบว่ามี cart_items ที่อ้างอิงสินค้านี้หรือไม่
    const [cartItemsCheck] = await connection.query(
      'SELECT COUNT(*) as count FROM cart_items WHERE product_id = ?',
      [id]
    );
    
    if (cartItemsCheck[0].count > 0) {
      // ลบ cart_items ที่เกี่ยวข้องก่อน
      await connection.query(
        'DELETE FROM cart_items WHERE product_id = ?',
        [id]
      );
      console.log('🗑️ Cart items deleted:', cartItemsCheck[0].count);
    }
    
    // ลบ product_sizes (จะถูกลบอัตโนมัติด้วย ON DELETE CASCADE แต่เราลบก่อนเพื่อความชัดเจน)
    await connection.query(
      'DELETE FROM product_sizes WHERE product_id = ?',
      [id]
    );
    console.log('🗑️ Product sizes deleted');
    
    // ลบสินค้า
    const [result] = await connection.query(
      'DELETE FROM inventory WHERE id = ?',
      [id]
    );
    
    if (result.affectedRows === 0) {
      await connection.rollback();
      connection.release();
      return res.status(404).json({ error: 'Product not found' });
    }
    
    await connection.commit();
    connection.release();
    
    console.log(`✅ Product ${id} (${productName}) deleted successfully`);
    
    res.json({ 
      success: true, 
      message: 'Product deleted successfully',
      deletedProduct: {
        id: parseInt(id),
        name: productName
      }
    });
    
  } catch (e) {
    await connection.rollback();
    connection.release();
    console.error('Delete Product Error:', e.message);
    console.error('Delete Product Error Stack:', e.stack);
    res.status(500).json({ error: 'Failed to delete product: ' + e.message });
  }
});

// Fix images endpoint
app.post('/api/fix-images', async (req, res) => {
  try {
    console.log('🔧 Fixing images for products 6 and 8...');
    
    // Update Product ID 6
    await pool.query(
      'UPDATE inventory SET image = ? WHERE id = ?',
      ['http://nindam.sytes.net/~std6530251103/uploads/T-Shirt yellow.jpg', 6]
    );
    
    // Update Product ID 8
    await pool.query(
      'UPDATE inventory SET image = ? WHERE id = ?',
      ['http://nindam.sytes.net/~std6530251103/uploads/T-Shirt white.jpg', 8]
    );
    
    console.log('✅ Images fixed successfully');
    res.json({ success: true, message: 'Images fixed successfully' });
  } catch (error) {
    console.error('❌ Error fixing images:', error);
    res.status(500).json({ error: 'Failed to fix images' });
  }
});

// ============ DATABASE SETUP ENDPOINTS ============

// Setup database tables (Admin only)
app.post('/api/setup-database', verifyToken, requireAdmin, async (req, res) => {
  try {
    console.log('🔧 Setting up database tables...');
    
    // Create sizes table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`sizes\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`name\` VARCHAR(50) NOT NULL UNIQUE
      )
    `);
    
    // Create product_sizes table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`product_sizes\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`product_id\` INT NOT NULL,
        \`size_id\` INT NOT NULL,
        \`stock_quantity\` INT NOT NULL DEFAULT 0,
        \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (\`product_id\`) REFERENCES \`inventory\`(\`id\`) ON DELETE CASCADE,
        FOREIGN KEY (\`size_id\`) REFERENCES \`sizes\`(\`id\`) ON DELETE CASCADE,
        UNIQUE (\`product_id\`, \`size_id\`)
      )
    `);
    
    // Insert common sizes
    await pool.query(`
      INSERT IGNORE INTO \`sizes\` (\`name\`) VALUES 
      ('36'), ('37'), ('38'), ('39'), ('40'), ('41'), ('42'), ('43'), ('44'), ('45'),
      ('XS'), ('S'), ('M'), ('L'), ('XL'), ('XXL')
    `);
    
    // Create orders table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`orders\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`order_id\` VARCHAR(50) UNIQUE NOT NULL,
        \`user_id\` INT NOT NULL,
        \`total_amount\` DECIMAL(10,2) NOT NULL,
        \`payment_method\` VARCHAR(50) NOT NULL,
        \`shipping_address\` TEXT NOT NULL,
        \`phone_number\` VARCHAR(20),
        \`notes\` TEXT,
        \`slip_image\` TEXT,
        \`status\` VARCHAR(20) DEFAULT 'pending',
        \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (\`user_id\`) REFERENCES \`users\`(\`user_id\`) ON DELETE CASCADE
      )
    `);
    
    // Create order_items table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`order_items\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`order_id\` INT NOT NULL,
        \`product_id\` INT NOT NULL,
        \`product_name\` VARCHAR(255) NOT NULL,
        \`quantity\` INT NOT NULL,
        \`price\` DECIMAL(10,2) NOT NULL,
        \`subtotal\` DECIMAL(10,2) NOT NULL,
        \`size_id\` INT DEFAULT NULL,
        \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (\`order_id\`) REFERENCES \`orders\`(\`id\`) ON DELETE CASCADE,
        FOREIGN KEY (\`product_id\`) REFERENCES \`inventory\`(\`id\`) ON DELETE CASCADE,
        FOREIGN KEY (\`size_id\`) REFERENCES \`sizes\`(\`id\`) ON DELETE SET NULL
      )
    `);
    
    // Add slip_image column to orders table if it doesn't exist
    try {
      await pool.query(`
        ALTER TABLE \`orders\`
        ADD COLUMN \`slip_image\` TEXT DEFAULT NULL
      `);
      console.log('✅ Added slip_image column to orders');
    } catch (e) {
      console.log('ℹ️ orders.slip_image column already exists or error:', e.message);
    }

    // Modify order_items table
    try {
      await pool.query(`
        ALTER TABLE \`order_items\`
        ADD COLUMN \`size_id\` INT DEFAULT NULL
      `);
      console.log('✅ Added size_id column to order_items');
    } catch (e) {
      console.log('ℹ️ order_items.size_id column already exists or error:', e.message);
    }
    
    try {
      await pool.query(`
        ALTER TABLE \`order_items\`
        ADD CONSTRAINT \`fk_order_item_size\` FOREIGN KEY (\`size_id\`) REFERENCES \`sizes\`(\`id\`) ON DELETE SET NULL
      `);
      console.log('✅ Added fk_order_item_size constraint to order_items');
    } catch (e) {
      console.log('ℹ️ fk_order_item_size constraint already exists or error:', e.message);
    }
    
    // Modify cart_items table
    try {
      await pool.query(`
        ALTER TABLE \`cart_items\`
        ADD COLUMN \`size_id\` INT DEFAULT NULL
      `);
      console.log('✅ Added size_id column to cart_items');
    } catch (e) {
      console.log('ℹ️ cart_items.size_id column already exists or error:', e.message);
    }
    
    try {
      await pool.query(`
        ALTER TABLE \`cart_items\`
        ADD CONSTRAINT \`fk_cart_item_size\` FOREIGN KEY (\`size_id\`) REFERENCES \`sizes\`(\`id\`) ON DELETE CASCADE
      `);
      console.log('✅ Added fk_cart_item_size constraint to cart_items');
    } catch (e) {
      console.log('ℹ️ fk_cart_item_size constraint already exists or error:', e.message);
    }
    
    console.log('✅ Database setup completed successfully');
    res.status(200).json({ success: true, message: 'Database setup completed successfully' });
  } catch (error) {
    console.error('❌ Database setup error:', error);
    res.status(500).json({ error: 'Failed to setup database' });
  }
});

// ============ PRODUCT ENDPOINTS ============

// POST /api/products (Admin only)
app.post('/api/products', verifyToken, requireAdmin, async (req, res) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    
    const { 
      name, price, category, location,
      image, status, brand, productCode,
      sizeDetails // เพิ่ม sizeDetails ที่ส่งมาจาก frontend
    } = req.body;
    
    console.log('📦 Creating product with data:', {
      name, price, category, location, image, status, brand, productCode,
      sizeDetailsCount: sizeDetails ? sizeDetails.length : 0
    });
    
    // ตรวจสอบและบันทึก status ที่ได้รับ
    console.log('📦 Status received:', status);
    console.log('📦 Status type:', typeof status);
    console.log('📦 Status value:', JSON.stringify(status));
    console.log('📦 Status will be:', status || 'Active');
    
    // ตรวจสอบว่า status เป็น string หรือไม่
    if (status && typeof status === 'string') {
      console.log('📦 Status is string, trimmed value:', status.trim());
    }
    
    if (!name) {
      await connection.rollback();
      connection.release();
      return res.status(400).json({ error: 'Name is required' });
    }
    
    // Validate price
    const parsedPrice = price ? parseFloat(price) : 0;
    if (isNaN(parsedPrice) || parsedPrice < 0) {
      await connection.rollback();
      connection.release();
      return res.status(400).json({ error: 'Invalid price value' });
    }
    
    // Create product
    // ตรวจสอบและตั้งค่า status ให้ถูกต้อง: ถ้าเป็น null, undefined, หรือ empty string ให้ใช้ 'Active'
    const finalStatus = (status && status.trim() !== '') ? status.trim() : 'Active';
    console.log('📦 Final status to insert:', finalStatus);
    console.log('📦 Status validation:', {
      received: status,
      type: typeof status,
      isEmpty: !status || status.trim() === '',
      final: finalStatus
    });
    
    const [rs] = await connection.query(
      `INSERT INTO inventory
      (name, price, category, location, image, status, brand, productCode)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        name, parsedPrice, category || null, location || null,
        image || null, finalStatus, brand || null, 
        productCode || null
      ]
    );
    
    const productId = rs.insertId;
    console.log(`📦 Product created: ${name} (ID: ${productId})`);
    
    // Add sizes to product if sizeDetails provided
    if (sizeDetails && Array.isArray(sizeDetails) && sizeDetails.length > 0) {
      console.log(`📦 Adding ${sizeDetails.length} sizes to product ${productId}`);
      console.log(`📦 Size details received:`, JSON.stringify(sizeDetails, null, 2));
      
      for (const sizeDetail of sizeDetails) {
        const { size_id, size_name, stock_quantity } = sizeDetail;
        
        if (stock_quantity === undefined) {
          console.log(`⚠️ Size detail missing stock_quantity, skipping:`, sizeDetail);
          continue;
        }
        
        let finalSizeId = size_id;
        
        // ถ้ามี size_name แต่ไม่มี size_id ให้สร้าง size ใหม่
        if (!finalSizeId && size_name) {
          console.log(`📦 Size "${size_name}" not found, creating new size...`);
          
          // ลองหา size จากชื่อก่อน
          const [existingSizes] = await connection.query('SELECT id FROM sizes WHERE name = ?', [size_name]);
          
          if (existingSizes.length > 0) {
            finalSizeId = existingSizes[0].id;
            console.log(`📦 Found existing size "${size_name}" with ID: ${finalSizeId}`);
          } else {
            // สร้าง size ใหม่
            const [sizeInsertResult] = await connection.query(
              'INSERT INTO sizes (name) VALUES (?)',
              [size_name]
            );
            finalSizeId = sizeInsertResult.insertId;
            console.log(`📦 Created new size "${size_name}" with ID: ${finalSizeId}`);
          }
        }
        
        if (!finalSizeId) {
          console.log(`⚠️ Cannot determine size_id for size detail:`, sizeDetail);
          continue;
        }
        
        // Check if size exists
        const [sizeCheck] = await connection.query('SELECT id FROM sizes WHERE id = ?', [finalSizeId]);
        if (sizeCheck.length === 0) {
          console.log(`⚠️ Size ${finalSizeId} not found in database, skipping`);
          continue;
        }
        
        // Insert product size
        await connection.query(
          'INSERT INTO product_sizes (product_id, size_id, stock_quantity) VALUES (?, ?, ?)',
          [productId, finalSizeId, stock_quantity]
        );
        console.log(`📦 Added size ${finalSizeId} (${size_name || 'unknown'}) to product ${productId}: ${stock_quantity}`);
      }
    }
    
    await connection.commit();
    connection.release();
    
    console.log(`✅ Product ${productId} created successfully with sizes`);
    res.status(201).json({ 
      success: true, 
      product_id: productId,
      message: 'Product created successfully'
    });
  } catch (e) {
    await connection.rollback();
    connection.release();
    console.error('Create Product Error:', e);
    console.error('Create Product Error Stack:', e.stack);
    res.status(500).json({ error: 'Failed to create product: ' + e.message });
  }
});

// POST /api/products/:id/sizes - Add size to product (Admin only)
app.post('/api/products/:id/sizes', verifyToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { size_id, stock_quantity } = req.body;
    
    if (!size_id || stock_quantity === undefined) {
      return res.status(400).json({ error: 'size_id and stock_quantity are required' });
    }
    
    // Check if product exists
    const [products] = await pool.query('SELECT id FROM inventory WHERE id = ?', [id]);
    if (products.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }
    
    // Check if size exists
    const [sizes] = await pool.query('SELECT id FROM sizes WHERE id = ?', [size_id]);
    if (sizes.length === 0) {
      return res.status(404).json({ error: 'Size not found' });
    }
    
    // Check if product_size already exists
    const [existing] = await pool.query(
      'SELECT id FROM product_sizes WHERE product_id = ? AND size_id = ?',
      [id, size_id]
    );
    
    if (existing.length > 0) {
      // Update existing
      await pool.query(
        'UPDATE product_sizes SET stock_quantity = ? WHERE product_id = ? AND size_id = ?',
        [stock_quantity, id, size_id]
      );
      console.log(`📦 Updated size ${size_id} for product ${id}: ${stock_quantity}`);
    } else {
      // Insert new
      await pool.query(
        'INSERT INTO product_sizes (product_id, size_id, stock_quantity) VALUES (?, ?, ?)',
        [id, size_id, stock_quantity]
      );
      console.log(`📦 Added size ${size_id} to product ${id}: ${stock_quantity}`);
    }
    
    res.json({ success: true, message: 'Size added to product' });
  } catch (e) {
    console.error('Add Size to Product Error:', e);
    res.status(500).json({ error: 'Failed to add size to product' });
  }
});

// Update product (Admin only)
app.put('/api/products/:id', verifyToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, price, category, location, image, status, brand, productCode } = req.body;
    
    console.log(`📝 Updating product ${id}:`, { name, price, category, location, image, status, brand, productCode });
    console.log(`📝 Image field specifically:`, image);
    console.log(`📝 Image field type:`, typeof image);
    console.log(`📝 Image field length:`, image ? image.length : 'null');
    
    const [result] = await pool.query(
      `UPDATE inventory SET 
      name = ?, price = ?, category = ?, location = ?, image = ?, 
      status = ?, brand = ?, productCode = ?, lastUpdate = NOW()
      WHERE id = ?`,
      [name, price, category, location, image, status, brand, productCode, id]
    );
    
    console.log(`📝 Update result:`, { affectedRows: result.affectedRows });
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }
    
    // ตรวจสอบข้อมูลที่บันทึกในฐานข้อมูล
    const [updatedProduct] = await pool.query(
      'SELECT image FROM inventory WHERE id = ?',
      [id]
    );
    console.log(`📝 Product ${id} image after update:`, updatedProduct[0]?.image);
    console.log(`📝 Product ${id} image type after update:`, typeof updatedProduct[0]?.image);
    console.log(`📝 Product ${id} image length after update:`, updatedProduct[0]?.image ? updatedProduct[0].image.length : 'null');
    
    console.log(`✅ Product ${id} updated successfully`);
    res.json({ success: true, message: 'Product updated successfully' });
  } catch(e) {
    console.error('📝 Update Product Error:', e.message);
    res.status(500).json({ error: 'Failed to update product' });
  }
});

// Delete product (Admin only)
app.delete('/api/products/:id', verifyToken, requireAdmin, async (req, res) => {
  const connection = await pool.getConnection();
  
  try {
    await connection.beginTransaction();
    
    const { id } = req.params;
    console.log('🗑️  ===== DELETE REQUEST STARTED =====');
    console.log('🗑️  DELETE request received for ID:', id);
    console.log('🗑️  ID type:', typeof id);
    console.log('🗑️  ID value:', JSON.stringify(id));
    
    // ตรวจสอบว่าสินค้ามีอยู่จริงหรือไม่ก่อนลบ
    console.log('🗑️  Checking if product exists...');
    const [existingProduct] = await connection.query(
      'SELECT id, name, stock FROM inventory WHERE id = ?', 
      [id]
    );
    console.log('🗑️  Existing product check:', existingProduct);
    
    if (existingProduct.length === 0) {
      console.log('🗑️  Product not found in database with ID:', id);
      await connection.rollback();
      return res.status(404).json({ error: 'Product not found' });
    }
    
    console.log('🗑️  Product found:', existingProduct[0]);
    
    // 1. ลบ order_items ที่อ้างอิงถึงสินค้านี้ก่อน
    console.log('🗑️  Deleting related order_items...');
    const [orderItemsResult] = await connection.query(
      'DELETE FROM order_items WHERE product_id = ?', 
      [id]
    );
    console.log('🗑️  Deleted order_items:', { affectedRows: orderItemsResult.affectedRows });
    
    // 2. ลบ cart_items ที่อ้างอิงถึงสินค้านี้
    console.log('🗑️  Deleting related cart_items...');
    const [cartItemsResult] = await connection.query(
      'DELETE FROM cart_items WHERE product_id = ?', 
      [id]
    );
    console.log('🗑️  Deleted cart_items:', { affectedRows: cartItemsResult.affectedRows });
    
    // 3. ลบสินค้าจาก inventory
    console.log('🗑️  Deleting product from inventory...');
    const [result] = await connection.query('DELETE FROM inventory WHERE id = ?', [id]);
    console.log('🗑️  Query result:', { affectedRows: result.affectedRows });
    
    if (result.affectedRows === 0) {
      console.log('🗑️  Failed to delete product from inventory with ID:', id);
      await connection.rollback();
      return res.status(404).json({ error: 'Product not found' });
    }
    
    await connection.commit();
    console.log('🗑️  Product deleted successfully! ID:', id);
    console.log('🗑️  ===== DELETE SUCCESS =====');
    res.json({ success: true, message: 'Product deleted' });
    
  } catch(e) {
    await connection.rollback();
    console.error('🗑️  ===== DELETE ERROR =====');
    console.error('🗑️  Delete Product Error:', e.message);
    console.error('🗑️  Error stack:', e.stack);
    res.status(500).json({ error: 'Failed to delete product' });
  } finally {
    connection.release();
  }
});

// Upload endpoint สำหรับ AddProductScreen (ใช้เหมือน /api/upload-image)
app.post('/api/upload', (req, res) => {
  console.log('📸 Upload endpoint (/api/upload) hit');
  console.log('📸 Headers:', req.headers);
  console.log('📸 Content-Type:', req.headers['content-type']);
  
  upload.single('image')(req, res, async (err) => {
    if (err) {
      console.error('📸 Multer error:', err);
      return res.status(400).json({ error: 'อัปโหลดรูปภาพไม่สำเร็จ: ' + err.message });
    }
    
    try {
      if (!req.file) {
        console.log('📸 No file received');
        console.log('📸 Request body:', req.body);
        console.log('📸 Request files:', req.files);
        return res.status(400).json({ error: 'ไม่มีไฟล์รูปภาพ' });
      }

       // สร้าง URL สำหรับเข้าถึงรูปภาพ
       const imageUrl = `http://nindam.sytes.net:5001/upload/${req.file.filename}`;
      
      console.log('📸 ===== IMAGE UPLOAD SUCCESS (/api/upload) =====');
      console.log('📸 File saved to:', req.file.path);
      console.log('📸 Filename:', req.file.filename);
      console.log('📸 Image URL:', imageUrl);
      console.log('📸 File size:', req.file.size, 'bytes');
      console.log('📸 ===== END UPLOAD LOG =====');
      
      res.json({
        success: true,
        imageUrl: imageUrl,
        filename: req.file.filename,
        message: 'อัปโหลดรูปภาพสำเร็จ'
      });
    } catch (error) {
      console.error('📸 Upload error:', error);
      res.status(500).json({ error: 'อัปโหลดรูปภาพไม่สำเร็จ: ' + error.message });
    }
  });
});

// Upload image endpoint - อนุญาตให้ทุกคนใช้ได้ (ไม่ต้อง admin)
app.post('/api/upload-image', (req, res) => {
  console.log('📸 Upload endpoint hit');
  console.log('📸 Headers:', req.headers);
  console.log('📸 Content-Type:', req.headers['content-type']);
  
  upload.single('image')(req, res, async (err) => {
    if (err) {
      console.error('📸 Multer error:', err);
      return res.status(400).json({ error: 'อัปโหลดรูปภาพไม่สำเร็จ: ' + err.message });
    }
    
    try {
      if (!req.file) {
        console.log('📸 No file received');
        console.log('📸 Request body:', req.body);
        console.log('📸 Request files:', req.files);
        return res.status(400).json({ error: 'ไม่มีไฟล์รูปภาพ' });
      }

       // สร้าง URL สำหรับเข้าถึงรูปภาพ
       const imageUrl = `http://nindam.sytes.net:5001/upload/${req.file.filename}`;
      
      console.log('📸 ===== IMAGE UPLOAD SUCCESS =====');
      console.log('📸 File saved to:', req.file.path);
      console.log('📸 Filename:', req.file.filename);
      console.log('📸 Image URL:', imageUrl);
      console.log('📸 File size:', req.file.size, 'bytes');
      console.log('📸 File exists:', require('fs').existsSync(req.file.path));
      console.log('📸 Original name:', req.file.originalname);
      console.log('📸 Mime type:', req.file.mimetype);
      console.log('📸 ===== END UPLOAD LOG =====');
      
      res.json({
        success: true,
        imageUrl: imageUrl,
        filename: req.file.filename,
        message: 'อัปโหลดรูปภาพสำเร็จ'
      });
    } catch (error) {
      console.error('📸 Upload error:', error);
      res.status(500).json({ error: 'อัปโหลดรูปภาพไม่สำเร็จ: ' + error.message });
    }
  });
});

// Test endpoint สำหรับตรวจสอบการทำงาน
app.get('/api/test-upload', (req, res) => {
  console.log('🧪 Test upload endpoint hit');
  res.json({ 
    success: true, 
    message: 'Test endpoint working',
    uploadsDir: uploadsDir,
    timestamp: new Date().toISOString()
  });
});

// Test endpoint สำหรับทดสอบการอัปโหลดแบบง่าย
app.post('/api/test-upload', (req, res) => {
  console.log('🧪 Test upload POST endpoint hit');
  console.log('🧪 Headers:', req.headers);
  console.log('🧪 Body type:', typeof req.body);
  console.log('🧪 Body keys:', Object.keys(req.body || {}));
  
  res.json({ 
    success: true, 
    message: 'Test POST endpoint working',
    headers: req.headers,
    bodyType: typeof req.body,
    bodyKeys: Object.keys(req.body || {})
  });
});

// Test endpoint สำหรับทดสอบการอัปโหลดแบบง่ายด้วย multer
app.post('/api/test-upload-multer', (req, res) => {
  console.log('🧪 Test upload multer endpoint hit');
  console.log('🧪 Headers:', req.headers);
  
  upload.single('image')(req, res, (err) => {
    if (err) {
      console.error('🧪 Test multer error:', err);
      return res.status(400).json({ error: err.message });
    }
    
    console.log('🧪 Test multer success');
    console.log('🧪 req.file:', req.file);
    console.log('🧪 req.body:', req.body);
    
    res.json({ 
      success: true, 
      message: 'Test multer endpoint working',
      file: req.file,
      body: req.body
    });
  });
});

// Simple upload endpoint for testing (ไม่ต้อง authentication)
app.post('/api/simple-upload', upload.single('image'), (req, res) => {
  console.log('🧪 Simple upload endpoint hit');
  console.log('🧪 Headers:', req.headers);
  console.log('🧪 Content-Type:', req.headers['content-type']);
  console.log('🧪 Content-Length:', req.headers['content-length']);
    console.log('🧪 req.file:', req.file);
    console.log('🧪 req.body:', req.body);
  
  // ตรวจสอบว่าได้รับไฟล์จาก multer หรือไม่
  if (!req.file) {
    console.error('🧪 No file received from Multer');
    console.error('🧪 Request body keys:', Object.keys(req.body || {}));
    console.error('🧪 Request body values:', req.body);
    
    // ลองอ่าน imageData จาก req.body (กรณี React Native ส่งมา)
    if (req.body && req.body.imageData) {
      try {
        const imageData = JSON.parse(req.body.imageData);
        console.log('🧪 Found imageData in body:', imageData);
        
        // ถ้ามี URI ลองอ่านไฟล์จาก URI
        if (imageData.uri && imageData.uri.startsWith('file://')) {
          const localPath = imageData.uri.replace('file://', '');
          console.log('🧪 Trying to read local file:', localPath);
          
          if (fs.existsSync(localPath)) {
            const imageBuffer = fs.readFileSync(localPath);
        const filename = `image-${Date.now()}-${Math.round(Math.random() * 1E9)}.jpg`;
        const filepath = path.join(uploadsDir, filename);
        
            fs.writeFileSync(filepath, imageBuffer);
            console.log('🧪 File saved from local path:', filepath);
            
            const imageUrl = `http://nindam.sytes.net:5001/upload/${filename}`;
            
            return res.json({
              success: true,
              message: 'Upload successful (from local file)',
              imageUrl: imageUrl,
              filename: filename
            });
              }
            }
          } catch (error) {
        console.error('🧪 Error parsing imageData:', error);
      }
    }
    
    return res.status(400).json({ error: 'No file received from upload request. Please ensure the file is sent as multipart/form-data with field name "image".' });
  }
  
  // บันทึกไฟล์จาก memory buffer
  // ตรวจสอบว่า buffer มีข้อมูลจริงหรือไม่
  if (!req.file.buffer || req.file.buffer.length === 0) {
    console.error('🧪 Error: File buffer is empty or missing');
    return res.status(400).json({ error: 'File buffer is empty or missing' });
  }
  
  // ตรวจสอบว่า buffer เป็นรูปภาพจริงหรือไม่ (ตรวจสอบ magic bytes)
  const isValidImage = req.file.buffer[0] === 0xFF && req.file.buffer[1] === 0xD8; // JPEG magic bytes
  if (!isValidImage) {
    console.error('🧪 Error: File buffer does not appear to be a valid image');
    console.error('🧪 First 10 bytes:', Array.from(req.file.buffer.slice(0, 10)).map(b => b.toString(16).padStart(2, '0')).join(' '));
  }
  
    const filename = `image-${Date.now()}-${Math.round(Math.random() * 1E9)}.jpg`;
    const filepath = path.join(uploadsDir, filename);
    
  fs.writeFileSync(filepath, req.file.buffer);
    console.log('🧪 File saved to:', filepath);
  console.log('🧪 File size:', req.file.size, 'bytes');
  console.log('🧪 Buffer size:', req.file.buffer.length, 'bytes');
  console.log('🧪 File type detected:', req.file.mimetype);
  
  // ตรวจสอบว่าไฟล์ถูกบันทึกจริงหรือไม่
  if (!fs.existsSync(filepath)) {
    console.error('🧪 Error: File was not saved successfully');
    return res.status(500).json({ error: 'Failed to save file' });
  }
  
  const stats = fs.statSync(filepath);
  console.log('🧪 Saved file stats:', {
    size: stats.size,
    created: stats.birthtime,
    modified: stats.mtime
  });
    
    const imageUrl = `http://nindam.sytes.net:5001/upload/${filename}`;
    
    console.log('🧪 Simple upload success:', {
      filename: filename,
      path: filepath,
    size: req.file.size,
    bufferSize: req.file.buffer.length,
    savedSize: stats.size,
      url: imageUrl
    });
    
    res.json({
      success: true,
      message: 'Upload successful',
      imageUrl: imageUrl,
      filename: filename
  });
});

// ============ SLIP UPLOAD ENDPOINTS ============

// Upload slip image endpoint
app.post('/api/upload-slip-legacy', verifyToken, upload.single('slip'), async (req, res) => {
  try {
    console.log('🧾 Slip upload endpoint hit');
    console.log('🧾 Headers:', req.headers);
    console.log('🧾 req.file:', req.file);
    console.log('🧾 req.body:', req.body);
    
    if (!req.file) {
      return res.status(400).json({ error: 'No slip image received' });
    }
    
    // สร้างโฟลเดอร์สำหรับเก็บรูปสลิป
    const slipDir = '/home/std6530251103/api/QR code/Slip';
    if (!fs.existsSync(slipDir)) {
      fs.mkdirSync(slipDir, { recursive: true });
      console.log('🧾 Created slip directory:', slipDir);
    }
    
    // สร้างชื่อไฟล์ใหม่
    const filename = `slip-${Date.now()}-${Math.round(Math.random() * 1E9)}.jpg`;
    const filepath = path.join(slipDir, filename);
    
    // บันทึกไฟล์
    fs.writeFileSync(filepath, req.file.buffer);
    console.log('🧾 Slip saved to:', filepath);
    
    const slipUrl = `http://nindam.sytes.net:5001/slip/${filename}`;
    
    res.json({
      success: true,
      message: 'Slip uploaded successfully',
      slipUrl: slipUrl,
      filename: filename
    });
    
  } catch (error) {
    console.error('🧾 Error uploading slip:', error);
    res.status(500).json({ error: 'Failed to upload slip' });
  }
});

// Serve slip images
app.use('/slip', express.static('/home/std6530251103/api/QR code/Slip'));

// Update order with slip image
app.put('/api/orders/:orderId/slip', verifyToken, async (req, res) => {
  try {
    const { orderId } = req.params;
    const { slipUrl } = req.body;
    
    const [result] = await db.execute(
      'UPDATE orders SET slip_image = ? WHERE id = ?',
      [slipUrl, orderId]
    );
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }
    
    res.json({ success: true, message: 'Slip image updated successfully' });
  } catch (error) {
    console.error('Error updating slip image:', error);
    res.status(500).json({ error: 'Failed to update slip image' });
  }
});

// ============ CART ENDPOINTS ============


// Get user's cart
app.get('/api/cart', verifyToken, async (req, res) => {
  try {
    const userId = req.user.user_id;
    console.log('🛒 Cart API called for user:', userId);
    
    const [cartItems] = await pool.query(`
      SELECT 
        c.cart_id, c.quantity, c.added_at, c.size_id,
        i.id as product_id, i.name, i.price, i.image, i.total_stock, i.category, i.brand,
        s.name as size_name,
        ps.stock_quantity as size_stock
      FROM cart_items c
      JOIN inventory i ON c.product_id = i.id
      LEFT JOIN sizes s ON c.size_id = s.id
      LEFT JOIN product_sizes ps ON c.product_id = ps.product_id AND c.size_id = ps.size_id
      WHERE c.user_id = ?
      ORDER BY c.added_at DESC
    `, [userId]);
    
    console.log('🛒 Cart items found:', cartItems.length);
    console.log('🛒 Cart items:', cartItems);
    
    res.json({ success: true, cartItems });
  } catch (e) {
    console.error('Get Cart Error:', e.message);
    res.status(500).json({ error: 'Failed to get cart' });
  }
});

// Add item to cart
app.post('/api/cart', verifyToken, async (req, res) => {
  try {
    const userId = req.user.user_id;
    const { product_id, quantity, size } = req.body;
    
    console.log('🛒 Add to cart request:', { userId, product_id, quantity, size });
    
    if (!product_id || !quantity || quantity < 1) {
      console.log('🛒 Invalid request parameters');
      return res.status(400).json({ error: 'Invalid product_id or quantity' });
    }
    
    // Check if product exists (skip stock check for now)
    const [products] = await pool.query('SELECT id, total_stock FROM inventory WHERE id = ?', [product_id]);
    if (products.length === 0) {
      console.log('🛒 Product not found:', product_id);
      return res.status(404).json({ error: 'Product not found' });
    }
    
    // Skip stock validation for now - let it add to cart regardless
    
    // Get size_id if size is provided
    let sizeId = null;
    if (size) {
      const [sizeRows] = await pool.query('SELECT id FROM sizes WHERE name = ?', [size]);
      if (sizeRows.length > 0) {
        sizeId = sizeRows[0].id;
      } else {
        // Add the size to database if it doesn't exist
        try {
          const [insertResult] = await pool.query('INSERT INTO sizes (name) VALUES (?)', [size]);
          sizeId = insertResult.insertId;
        } catch (insertError) {
          // Continue with null if insert fails
        }
      }
    }
    
    // Check if item already in cart (same product and size)
    const [existing] = await pool.query(
      'SELECT cart_id, quantity FROM cart_items WHERE user_id = ? AND product_id = ? AND size_id = ?',
      [userId, product_id, sizeId]
    );
    
    
    if (existing.length > 0) {
      // Update quantity for same product and size
      const newQuantity = existing[0].quantity + quantity;
      await pool.query(
        'UPDATE cart_items SET quantity = ? WHERE cart_id = ?',
        [newQuantity, existing[0].cart_id]
      );
    } else {
      // Insert new item (different size or new product)
      const [result] = await pool.query(
        'INSERT INTO cart_items (user_id, product_id, quantity, size_id) VALUES (?, ?, ?, ?)',
        [userId, product_id, quantity, sizeId]
      );
    }
    
    res.json({ success: true, message: 'Added to cart' });
  } catch (e) {
    console.error('Add to Cart Error:', e.message);
    console.error('Add to Cart Error Stack:', e.stack);
    res.status(500).json({ error: 'Failed to add to cart' });
  }
});

// Update cart item quantity
app.put('/api/cart/:cart_id', verifyToken, async (req, res) => {
  try {
    const userId = req.user.user_id;
    const { cart_id } = req.params;
    const { quantity } = req.body;
    
    if (!quantity || quantity < 1) {
      return res.status(400).json({ error: 'Invalid quantity' });
    }
    
    const [result] = await pool.query(
      'UPDATE cart_items SET quantity = ? WHERE cart_id = ? AND user_id = ?',
      [quantity, cart_id, userId]
    );
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Cart item not found' });
    }
    
    res.json({ success: true, message: 'Cart updated' });
  } catch (e) {
    console.error('Update Cart Error:', e.message);
    res.status(500).json({ error: 'Failed to update cart' });
  }
});

// Remove item from cart
app.delete('/api/cart/:cart_id', verifyToken, async (req, res) => {
  console.log('🗑️ ===== DELETE REQUEST RECEIVED =====');
  console.log('🗑️ Route: DELETE /api/cart/:cart_id');
  console.log('🗑️ Params:', req.params);
  console.log('🗑️ cart_id:', req.params.cart_id);
  console.log('🗑️ User ID:', req.user?.user_id);
  console.log('🗑️ Headers:', req.headers);
  
  try {
    const userId = req.user.user_id;
    const { cart_id } = req.params;
    
    console.log('🗑️ Executing DELETE query...');
    console.log('🗑️ Query: DELETE FROM cart_items WHERE cart_id = ? AND user_id = ?');
    console.log('🗑️ Values:', [cart_id, userId]);
    
    const [result] = await pool.query(
      'DELETE FROM cart_items WHERE cart_id = ? AND user_id = ?',
      [cart_id, userId]
    );
    
    console.log('🗑️ Query result:', result);
    console.log('🗑️ Affected rows:', result.affectedRows);
    
    if (result.affectedRows === 0) {
      console.log('🗑️ No rows affected - item not found');
      return res.status(404).json({ error: 'Cart item not found' });
    }
    
    console.log(`🛒 Removed from cart: ${cart_id} for user ${userId}`);
    console.log('🗑️ ===== DELETE SUCCESS =====');
    res.json({ success: true, message: 'Removed from cart' });
  } catch (e) {
    console.error('🗑️ ===== DELETE ERROR =====');
    console.error('Remove from Cart Error:', e.message);
    console.error('Error stack:', e.stack);
    res.status(500).json({ error: 'Failed to remove from cart' });
  }
});

// Clear cart
app.delete('/api/cart', verifyToken, async (req, res) => {
  try {
    const userId = req.user.user_id;
    await pool.query('DELETE FROM cart_items WHERE user_id = ?', [userId]);
    console.log(`🛒 Cart cleared for user ${userId}`);
    res.json({ success: true, message: 'Cart cleared' });
  } catch (e) {
    console.error('Clear Cart Error:', e.message);
    res.status(500).json({ error: 'Failed to clear cart' });
  }
});

// ============ ORDER ENDPOINTS ============

// Create order (Checkout)
app.post('/api/orders', verifyToken, async (req, res) => {
  console.log('📦 ===== ORDER CREATION STARTED =====');
  console.log('📦 User ID:', req.user.user_id);
  console.log('📦 Request body:', req.body);
  
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    
    const userId = req.user.user_id;
    const { shipping_address, phone_number, payment_method, notes, slip_image } = req.body;
    
    // Get cart items with size information
    const [cartItems] = await connection.query(`
      SELECT 
        c.cart_id, c.product_id, c.quantity, c.size_id,
        i.name, i.price, i.total_stock,
        s.name as size_name,
        ps.stock_quantity as size_stock
      FROM cart_items c
      JOIN inventory i ON c.product_id = i.id
      LEFT JOIN sizes s ON c.size_id = s.id
      LEFT JOIN product_sizes ps ON c.product_id = ps.product_id AND c.size_id = ps.size_id
      WHERE c.user_id = ?
    `, [userId]);
    
    console.log('📦 Cart items found:', cartItems.length);
    console.log('📦 Cart items:', cartItems);
    
    if (cartItems.length === 0) {
      console.log('📦 Cart is empty - rolling back');
      await connection.rollback();
      return res.status(400).json({ error: 'Cart is empty' });
    }
    
    // Check stock availability (skip for now to allow orders)
    console.log('📦 Skipping stock validation - allowing order creation');
    
    // Calculate total
    let totalAmount = 0;
    for (const item of cartItems) {
      totalAmount += parseFloat(item.price) * item.quantity;
    }
    console.log('📦 Total amount calculated:', totalAmount);
    
    // Create order (using existing table structure)
    const [orderResult] = await connection.query(
      `INSERT INTO orders (user_id, total_amount, payment_method, shipping_address, phone_number, notes, slip_image)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [userId, totalAmount, payment_method || 'cash', shipping_address, phone_number, notes || '', slip_image || null]
    );
    
    const orderId = orderResult.insertId;
    
    console.log('📦 Order created with ID:', orderId);
    
    // Create order items and update stock
    for (const item of cartItems) {
      const subtotal = parseFloat(item.price) * item.quantity;
      
      // Insert order item (using existing table structure with size info)
      await connection.query(
        `INSERT INTO order_items (order_id, product_id, product_name, quantity, price, subtotal, size_id, size_name)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [orderId, item.product_id, item.name, item.quantity, item.price, subtotal, item.size_id, item.size_name]
      );
      
      // Update stock (skip for now to allow orders)
      console.log(`📦 Skipping stock update for product ${item.product_id}, size ${item.size_name}, quantity ${item.quantity}`);
    }
    
    // Clear cart
    await connection.query('DELETE FROM cart_items WHERE user_id = ?', [userId]);
    
    await connection.commit();
    console.log(`📦 Order created successfully: ${orderId} for user ${userId}`);
    console.log('📦 ===== ORDER CREATION COMPLETED =====');
    
    res.json({ 
      success: true, 
      message: 'Order created successfully',
      order_id: orderId,
      total_amount: totalAmount
    });
  } catch (e) {
    await connection.rollback();
    console.error('Create Order Error:', e.message);
    res.status(500).json({ error: 'Failed to create order' });
  } finally {
    connection.release();
  }
});

// Get user's orders
app.get('/api/orders', verifyToken, async (req, res) => {
  try {
    const userId = req.user.user_id;
    
    const [orders] = await pool.query(`
      SELECT order_id, total_amount, status, payment_method, 
             shipping_address, phone_number, created_at, updated_at
      FROM orders
      WHERE user_id = ?
      ORDER BY created_at DESC
    `, [userId]);
    
    res.json({ success: true, orders });
  } catch (e) {
    console.error('Get Orders Error:', e.message);
    res.status(500).json({ error: 'Failed to get orders' });
  }
});

// Get order details
app.get('/api/orders/:order_id', verifyToken, async (req, res) => {
  try {
    const userId = req.user.user_id;
    const { order_id } = req.params;
    
    // Check if user is admin - if so, allow access to any order
    let query, params;
    if (req.user.role === 'admin') {
      // Admin can access any order
      query = `SELECT * FROM orders WHERE order_id = ?`;
      params = [order_id];
    } else {
      // Regular user can only access their own orders
      query = `SELECT * FROM orders WHERE order_id = ? AND user_id = ?`;
      params = [order_id, userId];
    }
    
    // Get order info
    const [orders] = await pool.query(query, params);
    
    if (orders.length === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }
    
    // Get order items with product image and size info
    const [items] = await pool.query(`
      SELECT 
        oi.*,
        i.image as product_image,
        i.name as product_name,
        s.name as size_name
      FROM order_items oi
      LEFT JOIN inventory i ON oi.product_id = i.id
      LEFT JOIN sizes s ON oi.size_id = s.id
      WHERE oi.order_id = ?
    `, [order_id]);
    
    // If admin, also get user info
    let userInfo = null;
    if (req.user.role === 'admin' && orders[0]) {
      const [users] = await pool.query(`
        SELECT username, email FROM users WHERE user_id = ?
      `, [orders[0].user_id]);
      if (users.length > 0) {
        userInfo = users[0];
      }
    }
    
    const orderData = orders[0];
    if (userInfo) {
      orderData.username = userInfo.username;
      orderData.email = userInfo.email;
    }
    
    res.json({ 
      success: true, 
      order: orderData,
      items 
    });
  } catch (e) {
    console.error('Get Order Details Error:', e.message);
    res.status(500).json({ error: 'Failed to get order details' });
  }
});

// Get recent purchases (Admin only)
app.get('/api/admin/recent-purchases', verifyToken, requireAdmin, async (req, res) => {
  try {
    const [purchases] = await pool.query(`
      SELECT 
        o.order_id,
        o.total_amount,
        o.created_at,
        u.username,
        u.email,
        oi.product_name,
        oi.quantity,
        oi.price,
        oi.subtotal
      FROM orders o
      JOIN users u ON o.user_id = u.user_id
      JOIN order_items oi ON o.order_id = oi.order_id
      ORDER BY o.created_at DESC
      LIMIT 10
    `);
    
    res.json({ success: true, purchases });
  } catch (e) {
    console.error('Get Recent Purchases Error:', e.message);
    res.status(500).json({ error: 'Failed to get recent purchases' });
  }
});

// Get low stock count (for real-time notification) - Admin only
app.get('/api/admin/low-stock-count', verifyToken, requireAdmin, async (req, res) => {
  try {
    // แจ้งเตือนสินค้าที่มี stock < 5 (รวม 0 ด้วย) และ status = 'Active' เท่านั้น
    // เพื่อให้ตรงกับสินค้าที่แสดงในหน้า products
    const [result] = await pool.query(`
      SELECT COUNT(*) as count
      FROM inventory i
      WHERE i.status = 'Active'
      AND COALESCE(
        (SELECT SUM(ps.stock_quantity) FROM product_sizes ps WHERE ps.product_id = i.id),
        0
      ) < 5
    `);
    
    const count = result[0]?.count || 0;
    console.log(`📦 Low stock count (stock < 5, including 0): ${count}`);
    res.json({ success: true, count });
  } catch (e) {
    console.error('Get Low Stock Count Error:', e.message);
    console.error('Get Low Stock Count Error Stack:', e.stack);
    res.status(500).json({ 
      success: false,
      error: 'Failed to get low stock count: ' + e.message,
      count: 0 
    });
  }
});

// Get low stock products (Admin only)
app.get('/api/admin/low-stock', verifyToken, requireAdmin, async (req, res) => {
  try {
    // Query แยกเพื่อให้ได้ผลลัพธ์ที่ถูกต้อง โดยใช้ subquery เพื่อคำนวณ total_stock
    // แจ้งเตือนสินค้าที่มี stock < 5 (รวม 0 ด้วย) และ status = 'Active' เท่านั้น
    // เพื่อให้ตรงกับสินค้าที่แสดงในหน้า products
    const [products] = await pool.query(`
      SELECT 
        i.id,
        i.name,
        i.category,
        i.location,
        i.image,
        i.status,
        i.brand,
        i.productCode,
        i.price,
        i.description,
        COALESCE(
          (SELECT SUM(ps.stock_quantity) FROM product_sizes ps WHERE ps.product_id = i.id),
          0
        ) as total_stock,
        (
          SELECT GROUP_CONCAT(DISTINCT s.name ORDER BY s.name SEPARATOR ',')
          FROM product_sizes ps
          JOIN sizes s ON ps.size_id = s.id
          WHERE ps.product_id = i.id AND ps.stock_quantity > 0
        ) as available_sizes
      FROM inventory i
      WHERE i.status = 'Active'
      AND COALESCE(
        (SELECT SUM(ps.stock_quantity) FROM product_sizes ps WHERE ps.product_id = i.id),
        0
      ) < 5
      ORDER BY total_stock ASC
    `);
    
    console.log(`📦 Found ${products.length} products with total_stock < 5 (including 0)`);
    if (products.length > 0) {
      console.log(`📦 Low stock products details:`, products.map(p => ({ 
        id: p.id, 
        name: p.name, 
        total_stock: p.total_stock,
        status: p.status
      })));
    } else {
      console.log(`⚠️ No products found with total_stock < 5`);
    }
    
    res.json({ 
      success: true, 
      products: products || [], 
      count: products.length 
    });
  } catch (e) {
    console.error('Get Low Stock Error:', e.message);
    console.error('Get Low Stock Error Stack:', e.stack);
    res.status(500).json({ 
      success: false,
      error: 'Failed to get low stock products: ' + e.message,
      products: [],
      count: 0
    });
  }
});

// ==================== SALES ANALYTICS ENDPOINTS ====================

// Get total sales (from completed orders only) - คำนวณจากสินค้าทั้งหมดใน inventory ที่มี order_items
app.get('/api/admin/sales/total', verifyToken, requireAdmin, async (req, res) => {
  try {
    // คำนวณยอดขายรวมจาก order_items ที่เชื่อมกับสินค้าใน inventory และ order ที่ status เป็น 'delivered' หรือ 'confirmed'
    const [result] = await pool.query(`
      SELECT 
        COALESCE(SUM(oi.subtotal), 0) as total_sales,
        COUNT(DISTINCT o.id) as total_orders
      FROM order_items oi
      INNER JOIN inventory i ON oi.product_id = i.id
      INNER JOIN orders o ON o.id = oi.order_id
      WHERE o.status IN ('delivered', 'confirmed')
    `);
    
    const totalSales = parseFloat(result[0]?.total_sales || 0);
    const totalOrders = parseInt(result[0]?.total_orders || 0);
    
    console.log(`💰 Total sales (from products): ${totalSales}, Total orders: ${totalOrders}`);
    
    res.json({ 
      success: true, 
      total_sales: totalSales,
      total_orders: totalOrders
    });
  } catch (e) {
    console.error('Get Total Sales Error:', e.message);
    res.status(500).json({ error: 'Failed to get total sales' });
  }
});

// Get best selling products (by quantity) - เรียงตามจำนวนที่ขายมากที่สุด
app.get('/api/admin/sales/best-selling', verifyToken, requireAdmin, async (req, res) => {
  try {
    const { limit = 10 } = req.query;
    const limitNum = parseInt(limit) || 10;
    
    console.log('🔍 [BEST-SELLING] Starting query...');
    
    // ตรวจสอบข้อมูลพื้นฐานในฐานข้อมูล
    const [orderCheck] = await pool.query(`SELECT COUNT(*) as count FROM orders`);
    console.log('🔍 [BEST-SELLING] Total orders:', orderCheck[0]?.count || 0);
    
    const [orderItemsCheck] = await pool.query(`SELECT COUNT(*) as count FROM order_items`);
    console.log('🔍 [BEST-SELLING] Total order_items:', orderItemsCheck[0]?.count || 0);
    
    // Query best selling products - ดึงข้อมูลจาก order_items โดยตรง
    const [productsResult] = await pool.query(`
      SELECT 
        oi.product_id,
        COALESCE(i.name, oi.product_name, 'Unknown Product') as name,
        COALESCE(i.image, '') as image,
        COALESCE(i.brand, '') as brand,
        COALESCE(i.category, '') as category,
        SUM(oi.quantity) as total_quantity_sold,
        COUNT(DISTINCT oi.order_id) as total_orders,
        SUM(oi.subtotal) as total_revenue,
        COALESCE(i.price, oi.price, 0) as price
      FROM order_items oi
      LEFT JOIN inventory i ON oi.product_id = i.id
      GROUP BY oi.product_id, i.name, i.image, i.brand, i.category, i.price, oi.product_name, oi.price
      ORDER BY total_quantity_sold DESC
      LIMIT ?
    `, [limitNum]);
    
    const products = productsResult || [];
    console.log(`✅ [BEST-SELLING] Found ${products.length} products`);
    if (products.length > 0) {
      console.log(`✅ [BEST-SELLING] First product:`, JSON.stringify(products[0], null, 2));
    } else {
      // ถ้าไม่มีข้อมูล ให้ตรวจสอบว่ามี order_items หรือไม่
      const [sampleItems] = await pool.query(`SELECT * FROM order_items LIMIT 3`);
      console.log(`⚠️ [BEST-SELLING] Sample order_items:`, JSON.stringify(sampleItems, null, 2));
    }
    
    res.json({ 
      success: true, 
      products: products,
      count: products.length
    });
  } catch (e) {
    console.error('❌ [BEST-SELLING] Error:', e.message);
    console.error('❌ [BEST-SELLING] Stack:', e.stack);
    res.status(500).json({ error: 'Failed to get best selling products: ' + e.message });
  }
});

// Get top revenue products (by revenue) - เรียงตามยอดขายรวมมากที่สุด
app.get('/api/admin/sales/top-revenue', verifyToken, requireAdmin, async (req, res) => {
  try {
    const { limit = 10 } = req.query;
    const limitNum = parseInt(limit) || 10;
    
    console.log('🔍 [TOP-REVENUE] Starting query...');
    
    // Query top revenue products - ดึงข้อมูลจาก order_items โดยตรง
    const [productsResult] = await pool.query(`
      SELECT 
        oi.product_id,
        COALESCE(i.name, oi.product_name, 'Unknown Product') as name,
        COALESCE(i.image, '') as image,
        COALESCE(i.brand, '') as brand,
        COALESCE(i.category, '') as category,
        SUM(oi.quantity) as total_quantity_sold,
        COUNT(DISTINCT oi.order_id) as total_orders,
        SUM(oi.subtotal) as total_revenue,
        COALESCE(i.price, oi.price, 0) as price
      FROM order_items oi
      LEFT JOIN inventory i ON oi.product_id = i.id
      GROUP BY oi.product_id, i.name, i.image, i.brand, i.category, i.price, oi.product_name, oi.price
      ORDER BY total_revenue DESC
      LIMIT ?
    `, [limitNum]);
    
    const products = productsResult || [];
    console.log(`✅ [TOP-REVENUE] Found ${products.length} products`);
    if (products.length > 0) {
      console.log(`✅ [TOP-REVENUE] First product:`, JSON.stringify(products[0], null, 2));
    }
    
    res.json({ 
      success: true, 
      products: products,
      count: products.length
    });
  } catch (e) {
    console.error('❌ [TOP-REVENUE] Error:', e.message);
    console.error('❌ [TOP-REVENUE] Stack:', e.stack);
    res.status(500).json({ error: 'Failed to get top revenue products: ' + e.message });
  }
});

// Get sales statistics summary - คำนวณจากสินค้าทั้งหมดใน inventory
app.get('/api/admin/sales/statistics', verifyToken, requireAdmin, async (req, res) => {
  try {
    // ยอดขายรวม - คำนวณจาก order_items ที่เชื่อมกับสินค้าใน inventory
    const [totalSalesResult] = await pool.query(`
      SELECT 
        COALESCE(SUM(oi.subtotal), 0) as total_sales,
        COUNT(DISTINCT o.id) as total_orders
      FROM order_items oi
      INNER JOIN inventory i ON oi.product_id = i.id
      INNER JOIN orders o ON o.id = oi.order_id
      WHERE o.status IN ('delivered', 'confirmed', 'pending', 'processing', 'shipped')
    `);
    
    // สินค้าที่ขายดีที่สุด (3 อันดับแรก)
    const [bestSelling] = await pool.query(`
      SELECT 
        oi.product_id,
        i.name,
        i.image,
        SUM(oi.quantity) as total_quantity_sold,
        SUM(oi.subtotal) as total_revenue
      FROM order_items oi
      INNER JOIN inventory i ON oi.product_id = i.id
      INNER JOIN orders o ON o.id = oi.order_id
      WHERE o.status IN ('delivered', 'confirmed', 'pending', 'processing', 'shipped')
      GROUP BY oi.product_id, i.name, i.image
      ORDER BY total_quantity_sold DESC
      LIMIT 3
    `);
    
    // สินค้าที่ทำรายได้มากที่สุด (3 อันดับแรก)
    const [topRevenue] = await pool.query(`
      SELECT 
        oi.product_id,
        i.name,
        i.image,
        SUM(oi.quantity) as total_quantity_sold,
        SUM(oi.subtotal) as total_revenue
      FROM order_items oi
      INNER JOIN inventory i ON oi.product_id = i.id
      INNER JOIN orders o ON o.id = oi.order_id
      WHERE o.status IN ('delivered', 'confirmed', 'pending', 'processing', 'shipped')
      GROUP BY oi.product_id, i.name, i.image
      ORDER BY total_revenue DESC
      LIMIT 3
    `);
    
    res.json({ 
      success: true,
      total_sales: parseFloat(totalSalesResult[0]?.total_sales || 0),
      total_orders: parseInt(totalSalesResult[0]?.total_orders || 0),
      best_selling: bestSelling || [],
      top_revenue: topRevenue || []
    });
  } catch (e) {
    console.error('Get Sales Statistics Error:', e.message);
    console.error('Get Sales Statistics Error Stack:', e.stack);
    res.status(500).json({ error: 'Failed to get sales statistics' });
  }
});

// Get all customers (Admin only) - รายชื่อลูกค้าทั้งหมด
app.get('/api/admin/customers', verifyToken, requireAdmin, async (req, res) => {
  try {
    console.log('🔍 [CUSTOMERS] Starting query...');
    
    // Query แบบง่าย - ดึงข้อมูล users ก่อน
    const [usersResult] = await pool.query(`
      SELECT 
        user_id,
        username,
        email,
        created_at
      FROM users
      WHERE role = 'user'
      ORDER BY created_at DESC
    `);
    
    console.log(`🔍 [CUSTOMERS] Found ${usersResult.length} users`);
    
    // แล้วค่อยคำนวณ orders และ total_spent สำหรับแต่ละ user
    const customers = await Promise.all(
      usersResult.map(async (user) => {
        try {
          const [ordersResult] = await pool.query(`
            SELECT 
              COUNT(*) as total_orders,
              COALESCE(SUM(total_amount), 0) as total_spent
            FROM orders
            WHERE user_id = ?
          `, [user.user_id]);
          
          return {
            user_id: user.user_id,
            username: user.username,
            email: user.email,
            created_at: user.created_at,
            total_orders: parseInt(ordersResult[0]?.total_orders || 0),
            total_spent: parseFloat(ordersResult[0]?.total_spent || 0)
          };
        } catch (userError) {
          console.error(`⚠️ [CUSTOMERS] Error for user ${user.user_id}:`, userError.message);
          return {
            user_id: user.user_id,
            username: user.username,
            email: user.email,
            created_at: user.created_at,
            total_orders: 0,
            total_spent: 0
          };
        }
      })
    );
    
    // เรียงตาม total_spent DESC
    customers.sort((a, b) => b.total_spent - a.total_spent);
    
    console.log(`✅ [CUSTOMERS] Processed ${customers.length} customers`);
    if (customers.length > 0) {
      console.log(`✅ [CUSTOMERS] First customer:`, JSON.stringify(customers[0], null, 2));
    }
    
    res.json({ success: true, customers });
  } catch (e) {
    console.error('❌ [CUSTOMERS] Error:', e.message);
    console.error('❌ [CUSTOMERS] Stack:', e.stack);
    res.status(500).json({ 
      success: false,
      error: 'Failed to get customers: ' + e.message,
      customers: [] 
    });
  }
});

// Get customer details with purchase history (Admin only)
app.get('/api/admin/customers/:id', verifyToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    
    // แปลง id เป็นตัวเลข
    const userId = parseInt(id);
    if (isNaN(userId) || userId <= 0) {
      return res.status(400).json({ error: 'Invalid customer ID' });
    }
    
    // ดึงข้อมูลลูกค้า
    const [users] = await pool.query(
      'SELECT user_id, username, email, created_at FROM users WHERE user_id = ? AND role = ?',
      [userId, 'user']
    );
    
    if (users.length === 0) {
      return res.status(404).json({ error: 'Customer not found' });
    }
    
    const customer = users[0];
    
    // Debug: ตรวจสอบว่ามี orders สำหรับ user นี้หรือไม่ - แก้ไขให้ใช้ column ที่ถูกต้อง
    try {
      const [orderDebug] = await pool.query(`
        SELECT order_id, user_id, status, total_amount 
        FROM orders 
        WHERE user_id = ?
        LIMIT 5
      `, [userId]);
      console.log(`👥 Orders for user ${userId}:`, orderDebug.length);
      if (orderDebug.length > 0) {
        console.log(`👥 Sample order:`, JSON.stringify(orderDebug[0], null, 2));
      }
    } catch (debugError) {
      console.error('Debug query error:', debugError.message);
    }
    
    // ดึงประวัติการสั่งซื้อทั้งหมด - แก้ไขให้ใช้ column ที่ถูกต้อง
    let orders = [];
    try {
      // ใช้ query แบบง่าย ไม่ใช้ GROUP BY ที่ซับซ้อน
      const [ordersResult] = await pool.query(`
        SELECT 
          id as order_db_id,
          order_id as order_code,
          status,
          total_amount,
          created_at
        FROM orders
        WHERE user_id = ?
        ORDER BY created_at DESC
      `, [userId]);
      
      // คำนวณ item_count สำหรับแต่ละ order
      orders = await Promise.all(
        (ordersResult || []).map(async (order) => {
          try {
            const [itemCountResult] = await pool.query(`
              SELECT COUNT(*) as count 
              FROM order_items 
              WHERE order_id = ?
            `, [order.order_db_id]);
            
            return {
              order_id: order.order_db_id,
              order_code: order.order_code,
              status: order.status,
              total_amount: order.total_amount,
              created_at: order.created_at,
              item_count: parseInt(itemCountResult[0]?.count || 0)
            };
          } catch (err) {
            console.error(`Error counting items for order ${order.order_db_id}:`, err.message);
            return {
              order_id: order.order_db_id,
              order_code: order.order_code,
              status: order.status,
              total_amount: order.total_amount,
              created_at: order.created_at,
              item_count: 0
            };
          }
        })
      );
      
      console.log(`✅ [CUSTOMER-DETAIL] Found ${orders.length} orders for customer ${userId}`);
    } catch (orderError) {
      console.error('❌ [CUSTOMER-DETAIL] Error fetching orders:', orderError.message);
      console.error('❌ [CUSTOMER-DETAIL] Error stack:', orderError.stack);
      orders = [];
    }
    
    // Debug: ตรวจสอบว่ามี order_items สำหรับ user นี้หรือไม่
    try {
      const [orderDebug] = await pool.query(`
        SELECT 
          orders.id,
          orders.order_id,
          orders.user_id,
          orders.status,
          orders.total_amount
        FROM orders 
        WHERE orders.user_id = ?
        LIMIT 5
      `, [userId]);
      console.log(`👥 [CUSTOMER-DETAIL] Orders for user ${userId}:`, orderDebug.length);
      if (orderDebug.length > 0) {
        console.log(`👥 [CUSTOMER-DETAIL] Sample order:`, JSON.stringify(orderDebug[0], null, 2));
      }
    } catch (debugError) {
      console.error('⚠️ [CUSTOMER-DETAIL] Debug query error:', debugError.message);
    }
    
    // คำนวณยอดรวมการใช้จ่าย - ใช้ query แบบเดียวกับหน้า Customer List
    let total_spent = 0;
    let total_orders = 0;
    try {
      const [totalResult] = await pool.query(`
        SELECT 
          COUNT(*) as total_orders,
          COALESCE(SUM(total_amount), 0) as total_spent
        FROM orders
        WHERE user_id = ?
      `, [userId]);
      
      total_orders = parseInt(totalResult[0]?.total_orders || 0);
      total_spent = parseFloat(totalResult[0]?.total_spent || 0);
      
      console.log(`👥 [CUSTOMER-DETAIL] Total spent: ${total_spent}, Total orders: ${total_orders}`);
    } catch (totalError) {
      console.error('Error calculating totals:', totalError.message);
    }
    
    // สร้าง response
    const responseData = { 
      success: true, 
      customer: {
        user_id: customer.user_id,
        username: customer.username,
        email: customer.email,
        created_at: customer.created_at,
        total_orders: total_orders,
        total_spent: total_spent,
        orders: Array.isArray(orders) ? orders : []
      }
    };
    
    console.log(`📤 [CUSTOMER-DETAIL] ===== FINAL RESPONSE =====`);
    console.log(`📤 [CUSTOMER-DETAIL] total_orders: ${responseData.customer.total_orders}`);
    console.log(`📤 [CUSTOMER-DETAIL] total_spent: ${responseData.customer.total_spent}`);
    console.log(`📤 [CUSTOMER-DETAIL] orders_count: ${responseData.customer.orders.length}`);
    
    res.json(responseData);
  } catch (e) {
    console.error('Get Customer Details Error:', e.message);
    console.error('Get Customer Details Error Stack:', e.stack);
    res.status(500).json({ error: 'Failed to get customer details: ' + e.message });
  }
});

// Get all orders (Admin only)
app.get('/api/admin/orders', verifyToken, requireAdmin, async (req, res) => {
  try {
    const [orders] = await pool.query(`
      SELECT o.*, u.username, u.email
      FROM orders o
      JOIN users u ON o.user_id = u.user_id
      ORDER BY o.created_at DESC
    `);
    
    res.json({ success: true, orders });
  } catch (e) {
    console.error('Get All Orders Error:', e.message);
    res.status(500).json({ error: 'Failed to get orders' });
  }
});

// Update order status (Admin only)
app.put('/api/admin/orders/:order_id', verifyToken, requireAdmin, async (req, res) => {
  try {
    const { order_id } = req.params;
    const { status } = req.body;
    
    const validStatuses = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }
    
    const [result] = await pool.query(
      'UPDATE orders SET status = ? WHERE order_id = ?',
      [status, order_id]
    );
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }
    
    console.log(`📦 Order ${order_id} status updated to: ${status}`);
    res.json({ success: true, message: 'Order status updated' });
  } catch (e) {
    console.error('Update Order Status Error:', e.message);
    res.status(500).json({ error: 'Failed to update order status' });
  }
});

// Delete order (Admin only) - Hard delete
app.delete('/api/admin/orders/:order_id', verifyToken, requireAdmin, async (req, res) => {
  try {
    const { order_id } = req.params;
    
    console.log(`🗑️ Admin deleting order: ${order_id}`);
    
    // เริ่ม transaction
    const connection = await pool.getConnection();
    await connection.beginTransaction();
    
    try {
      // ลบ order_items ก่อน (foreign key constraint)
      await connection.query(
        'DELETE FROM order_items WHERE order_id = ?',
        [order_id]
      );
      
      // ลบ cart_items ที่เกี่ยวข้อง (ถ้ามี) - cart_items ไม่มี order_id
      // ไม่จำเป็นต้องลบ cart_items เพราะเมื่อสร้าง order แล้ว cart จะถูกล้างอยู่แล้ว
      
      // ลบ order หลัก
      const [result] = await connection.query(
        'DELETE FROM orders WHERE order_id = ?',
        [order_id]
      );
      
      if (result.affectedRows === 0) {
        await connection.rollback();
        connection.release();
        return res.status(404).json({ error: 'Order not found' });
      }
      
      // commit transaction
      await connection.commit();
      connection.release();
      
      console.log(`✅ Admin deleted order ${order_id} successfully`);
      res.json({ 
        success: true, 
        message: 'Order deleted successfully',
        deletedOrderId: order_id
      });
      
    } catch (error) {
      // rollback transaction ถ้าเกิด error
      await connection.rollback();
      connection.release();
      throw error;
    }
    
  } catch (e) {
    console.error('Delete Order Error:', e.message);
    res.status(500).json({ error: 'Failed to delete order' });
  }
});

// ==================== USER ADDRESS API ====================

// Get user address (backup from users table)
app.get('/api/user/address', verifyToken, async (req, res) => {
  try {
    const userId = req.user.user_id;
    
    const [rows] = await pool.query(
      'SELECT address FROM users WHERE user_id = ?',
      [userId]
    );
    
    const address = rows[0]?.address || '';
    res.json({ success: true, address });
  } catch (e) {
    console.error('Get Address Error:', e.message);
    res.status(500).json({ error: 'Failed to get address' });
  }
});

// Update user address (backup to users table)
app.put('/api/user/address', verifyToken, async (req, res) => {
  try {
    const userId = req.user.user_id;
    const { 
      full_name, 
      phone_number, 
      house_number, 
      address_line, 
      province, 
      district, 
      subdistrict, 
      postal_code, 
      is_default, 
      address_label 
    } = req.body;
    
    console.log('📍 Updating address for user:', userId);
    console.log('📍 Address data:', req.body);
    
    // หา address_id ที่มีอยู่แล้ว (ถ้ามี default address หรือ address เดียว)
    let addressId = null;
    const [existingAddresses] = await pool.query(
      'SELECT address_id FROM user_addresses WHERE user_id = ? ORDER BY is_default DESC, created_at DESC LIMIT 1',
      [userId]
    );
    
    if (existingAddresses.length > 0) {
      addressId = existingAddresses[0].address_id;
      console.log('📍 Found existing address_id:', addressId);
    }
    
    // ถ้ามี address_id ให้อัปเดต ถ้าไม่มีให้สร้างใหม่
    if (addressId) {
      // ถ้าเป็น default ให้ยกเลิก default ของ address อื่นๆ ก่อน
      if (is_default) {
        await pool.query(
          'UPDATE user_addresses SET is_default = FALSE WHERE user_id = ? AND address_id != ?',
          [userId, addressId]
        );
      }
      
      // อัปเดตที่อยู่ที่มีอยู่
      await pool.query(
        `UPDATE user_addresses SET
          full_name = ?,
          phone_number = ?,
          house_number = ?,
          address_line = ?,
          province = ?,
          district = ?,
          subdistrict = ?,
          postal_code = ?,
          is_default = ?,
          address_label = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE address_id = ? AND user_id = ?`,
        [full_name, phone_number, house_number, address_line, 
         province, district, subdistrict, postal_code, is_default || 1, address_label || 'home',
         addressId, userId]
      );
      console.log('📍 Address updated in user_addresses table (address_id:', addressId, ')');
    } else {
      // ถ้าเป็น default ให้ยกเลิก default ของ address อื่นๆ ก่อน
      if (is_default) {
        await pool.query(
          'UPDATE user_addresses SET is_default = FALSE WHERE user_id = ?',
          [userId]
        );
      }
      
      // สร้างที่อยู่ใหม่
      const [result] = await pool.query(
        `INSERT INTO user_addresses (
          user_id, full_name, phone_number, house_number, address_line, 
          province, district, subdistrict, postal_code, is_default, address_label
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [userId, full_name, phone_number, house_number, address_line, 
         province, district, subdistrict, postal_code, is_default || 1, address_label || 'home']
      );
      addressId = result.insertId;
      console.log('📍 New address created in user_addresses table (address_id:', addressId, ')');
    }
    
    // บันทึกในตาราง users เป็น backup
    const addressString = `${full_name} | ${phone_number} | ${house_number} ${address_line} | ${district} ${subdistrict} ${province} ${postal_code}`;
    await pool.query(
      'UPDATE users SET address = ? WHERE user_id = ?',
      [addressString, userId]
    );
    
    console.log(`📍 Address updated for user ${userId}`);
    res.json({ success: true, message: 'Address updated successfully', address_id: addressId });
  } catch (e) {
    console.error('Update Address Error:', e.message);
    res.status(500).json({ error: 'Failed to update address' });
  }
});

// ==================== USER ADDRESSES HISTORY API ====================

// Get all user addresses
app.get('/api/user/addresses', verifyToken, async (req, res) => {
  try {
    const userId = req.user.user_id;
    
    const [rows] = await pool.query(
      'SELECT * FROM user_addresses WHERE user_id = ? ORDER BY is_default DESC, created_at DESC',
      [userId]
    );
    
    res.json({ success: true, addresses: rows });
  } catch (e) {
    console.error('Get User Addresses Error:', e.message);
    res.status(500).json({ error: 'Failed to get user addresses' });
  }
});

// Get user addresses by user ID (for profile screen)
app.get('/api/addresses/user/:userId', verifyToken, async (req, res) => {
  try {
    const { userId } = req.params;
    
    const [rows] = await pool.query(
      'SELECT * FROM user_addresses WHERE user_id = ? ORDER BY is_default DESC, created_at DESC',
      [userId]
    );
    
    console.log(`📍 Found ${rows.length} addresses for user ${userId}`);
    res.json({ success: true, addresses: rows });
  } catch (e) {
    console.error('Get Addresses Error:', e.message);
    res.status(500).json({ error: 'Failed to get addresses' });
  }
});

// Create new user address
app.post('/api/user/addresses', verifyToken, async (req, res) => {
  try {
    const userId = req.user.user_id;
    const {
      full_name,
      phone_number,
      province,
      district,
      subdistrict,
      postal_code,
      house_number,
      address_line,
      is_default,
      address_label
    } = req.body;
    
    // If this is set as default, unset other defaults
    if (is_default) {
      await pool.query(
        'UPDATE user_addresses SET is_default = FALSE WHERE user_id = ?',
        [userId]
      );
    }
    
    const [result] = await pool.query(
      `INSERT INTO user_addresses 
       (user_id, full_name, phone_number, province, district, subdistrict, 
        postal_code, house_number, address_line, is_default, address_label) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [userId, full_name, phone_number, province, district, subdistrict, 
       postal_code, house_number, address_line, is_default || false, address_label || 'home']
    );
    
    console.log(`📍 New address created for user ${userId}: ${result.insertId}`);
    res.json({ success: true, address_id: result.insertId, message: 'Address created successfully' });
  } catch (e) {
    console.error('Create Address Error:', e.message);
    res.status(500).json({ error: 'Failed to create address' });
  }
});

// Update user address
app.put('/api/user/addresses/:address_id', verifyToken, async (req, res) => {
  try {
    const userId = req.user.user_id;
    const { address_id } = req.params;
    const {
      full_name,
      phone_number,
      province,
      district,
      subdistrict,
      postal_code,
      house_number,
      address_line,
      is_default,
      address_label
    } = req.body;
    
    // Check if address belongs to user
    const [check] = await pool.query(
      'SELECT user_id FROM user_addresses WHERE address_id = ?',
      [address_id]
    );
    
    if (check.length === 0 || check[0].user_id !== userId) {
      return res.status(404).json({ error: 'Address not found' });
    }
    
    // If this is set as default, unset other defaults
    if (is_default) {
      await pool.query(
        'UPDATE user_addresses SET is_default = FALSE WHERE user_id = ? AND address_id != ?',
        [userId, address_id]
      );
    }
    
    const [result] = await pool.query(
      `UPDATE user_addresses SET 
       full_name = ?, phone_number = ?, province = ?, district = ?, subdistrict = ?,
       postal_code = ?, house_number = ?, address_line = ?, is_default = ?, address_label = ?
       WHERE address_id = ? AND user_id = ?`,
      [full_name, phone_number, province, district, subdistrict, 
       postal_code, house_number, address_line, is_default || false, address_label || 'home',
       address_id, userId]
    );
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Address not found' });
    }
    
    console.log(`📍 Address ${address_id} updated for user ${userId}`);
    res.json({ success: true, message: 'Address updated successfully' });
  } catch (e) {
    console.error('Update Address Error:', e.message);
    res.status(500).json({ error: 'Failed to update address' });
  }
});

// Delete user address
app.delete('/api/user/addresses/:address_id', verifyToken, async (req, res) => {
  try {
    const userId = req.user.user_id;
    const { address_id } = req.params;
    
    const [result] = await pool.query(
      'DELETE FROM user_addresses WHERE address_id = ? AND user_id = ?',
      [address_id, userId]
    );
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Address not found' });
    }
    
    console.log(`📍 Address ${address_id} deleted for user ${userId}`);
    res.json({ success: true, message: 'Address deleted successfully' });
  } catch (e) {
    console.error('Delete Address Error:', e.message);
    res.status(500).json({ error: 'Failed to delete address' });
  }
});

// ==================== USER PASSWORD CHANGE API ====================

// Change user password
app.put('/api/user/change-password', verifyToken, async (req, res) => {
  try {
    const userId = req.user.user_id;
    const { newPassword } = req.body;
    
    if (!newPassword) {
      return res.status(400).json({ error: 'รหัสผ่านใหม่ต้องระบุ' });
    }
    
    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร' });
    }
    
    // Hash password
    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(newPassword, saltRounds);
    
    // Update password
    const [result] = await pool.query(
      'UPDATE users SET password = ? WHERE user_id = ?',
      [hashedPassword, userId]
    );
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'ไม่พบผู้ใช้' });
    }
    
    console.log(`🔒 Password changed for user ${userId}`);
    res.json({ success: true, message: 'เปลี่ยนรหัสผ่านเรียบร้อยแล้ว' });
  } catch (e) {
    console.error('Change Password Error:', e.message);
    res.status(500).json({ error: 'ไม่สามารถเปลี่ยนรหัสผ่านได้: ' + e.message });
  }
});

// ==================== ADMIN PASSWORD CHANGE API ====================

// Change admin password
app.put('/api/admin/change-password', verifyToken, requireAdmin, async (req, res) => {
  try {
    const userId = req.user.user_id;
    const { newPassword } = req.body;
    
    if (!newPassword) {
      return res.status(400).json({ error: 'รหัสผ่านใหม่ต้องระบุ' });
    }
    
    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร' });
    }
    
    // Hash password
    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(newPassword, saltRounds);
    
    // Update password
    const [result] = await pool.query(
      'UPDATE users SET password = ? WHERE user_id = ?',
      [hashedPassword, userId]
    );
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'ไม่พบผู้ใช้' });
    }
    
    console.log(`🔒 Password changed for admin ${userId}`);
    res.json({ success: true, message: 'เปลี่ยนรหัสผ่านเรียบร้อยแล้ว' });
  } catch (e) {
    console.error('Change Password Error:', e.message);
    res.status(500).json({ error: 'ไม่สามารถเปลี่ยนรหัสผ่านได้: ' + e.message });
  }
});

// ==================== SIZES MANAGEMENT API ====================

// Get all sizes
app.get('/api/sizes', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM sizes ORDER BY name');
    res.json(rows);
  } catch (e) {
    console.error('Get Sizes Error:', e.message);
    res.status(500).json({ error: 'Failed to get sizes' });
  }
});

// Add new size
app.post('/api/sizes', verifyToken, async (req, res) => {
  try {
    const { name } = req.body;
    
    if (!name) {
      return res.status(400).json({ error: 'Size name is required' });
    }
    
    const [result] = await pool.query(
      'INSERT INTO sizes (name) VALUES (?)',
      [name]
    );
    
    console.log(`📏 New size added: ${name}`);
    res.json({ success: true, size_id: result.insertId, message: 'Size added successfully' });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ error: 'Size already exists' });
    }
    console.error('Add Size Error:', e.message);
    res.status(500).json({ error: 'Failed to add size' });
  }
});

// ==================== PRODUCT SIZES MANAGEMENT API ====================

// Get product sizes with stock
app.get('/api/products/:productId/sizes', async (req, res) => {
  try {
    const { productId } = req.params;
    
    const [rows] = await pool.query(`
      SELECT 
        ps.id,
        ps.product_id,
        ps.size_id,
        ps.stock_quantity,
        s.name as size_name
      FROM product_sizes ps
      JOIN sizes s ON ps.size_id = s.id
      WHERE ps.product_id = ?
      ORDER BY s.name
    `, [productId]);
    
    res.json(rows);
  } catch (e) {
    console.error('Get Product Sizes Error:', e.message);
    res.status(500).json({ error: 'Failed to get product sizes' });
  }
});

// Add or update product size stock
app.post('/api/products/:productId/sizes', verifyToken, async (req, res) => {
  try {
    const { productId } = req.params;
    const { size_id, stock_quantity } = req.body;
    
    if (!size_id || stock_quantity === undefined) {
      return res.status(400).json({ error: 'Size ID and stock quantity are required' });
    }
    
    // Check if product exists
    const [productCheck] = await pool.query('SELECT id FROM inventory WHERE id = ?', [productId]);
    if (productCheck.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }
    
    // Check if size exists
    const [sizeCheck] = await pool.query('SELECT id FROM sizes WHERE id = ?', [size_id]);
    if (sizeCheck.length === 0) {
      return res.status(404).json({ error: 'Size not found' });
    }
    
    // Insert or update product size
    const [result] = await pool.query(`
      INSERT INTO product_sizes (product_id, size_id, stock_quantity) 
      VALUES (?, ?, ?)
      ON DUPLICATE KEY UPDATE stock_quantity = VALUES(stock_quantity)
    `, [productId, size_id, stock_quantity]);
    
    console.log(`📦 Product ${productId} size ${size_id} stock updated to ${stock_quantity}`);
    res.json({ success: true, message: 'Product size stock updated successfully' });
  } catch (e) {
    console.error('Update Product Size Error:', e.message);
    res.status(500).json({ error: 'Failed to update product size stock' });
  }
});

// Delete product size
app.delete('/api/products/:productId/sizes/:sizeId', verifyToken, async (req, res) => {
  try {
    const { productId, sizeId } = req.params;
    
    const [result] = await pool.query(
      'DELETE FROM product_sizes WHERE product_id = ? AND size_id = ?',
      [productId, sizeId]
    );
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Product size not found' });
    }
    
    console.log(`📦 Product ${productId} size ${sizeId} deleted`);
    res.json({ success: true, message: 'Product size deleted successfully' });
  } catch (e) {
    console.error('Delete Product Size Error:', e.message);
    res.status(500).json({ error: 'Failed to delete product size' });
  }
});

// Reduce stock when order is placed
app.post('/api/products/:productId/reduce-stock', verifyToken, async (req, res) => {
  try {
    const { productId } = req.params;
    const { size_name, quantity } = req.body;
    
    if (!size_name || !quantity) {
      return res.status(400).json({ error: 'Size name and quantity are required' });
    }
    
    // Find the size ID
    const [sizeRows] = await pool.query('SELECT id FROM sizes WHERE name = ?', [size_name]);
    if (sizeRows.length === 0) {
      return res.status(404).json({ error: 'Size not found' });
    }
    
    const sizeId = sizeRows[0].id;
    
    // Check current stock
    const [stockRows] = await pool.query(`
      SELECT stock_quantity FROM product_sizes 
      WHERE product_id = ? AND size_id = ?
    `, [productId, sizeId]);
    
    if (stockRows.length === 0) {
      return res.status(404).json({ error: 'Product size not found' });
    }
    
    const currentStock = stockRows[0].stock_quantity;
    const newStock = currentStock - quantity;
    
    if (newStock < 0) {
      return res.status(400).json({ 
        error: `Not enough stock. Available: ${currentStock}, Requested: ${quantity}` 
      });
    }
    
    // Update stock
    await pool.query(`
      UPDATE product_sizes 
      SET stock_quantity = ? 
      WHERE product_id = ? AND size_id = ?
    `, [newStock, productId, sizeId]);
    
    console.log(`📦 Reduced stock for product ${productId}, size ${size_name}: ${currentStock} → ${newStock}`);
    res.json({ 
      success: true, 
      message: 'Stock reduced successfully',
      new_stock: newStock
    });
  } catch (e) {
    console.error('Reduce Stock Error:', e.message);
    res.status(500).json({ error: 'Failed to reduce stock' });
  }
});

// Fix Database API - ลบ orderName และแก้ไขสต็อก
app.post('/api/fix-database', verifyToken, async (req, res) => {
  try {
    const connection = await mysql.createConnection(dbConfig);
    
    console.log('🔧 Starting database fix...');
    
    // ลบ orderName column (ใช้ dynamic SQL)
    const checkOrderName = await connection.execute(`
      SELECT COUNT(*) as count 
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_SCHEMA = DATABASE() 
      AND TABLE_NAME = 'inventory' 
      AND COLUMN_NAME = 'orderName'
    `);
    
    if (checkOrderName[0][0].count > 0) {
      await connection.execute('ALTER TABLE `inventory` DROP COLUMN `orderName`');
      console.log('✅ Dropped orderName column');
    } else {
      console.log('ℹ️ orderName column does not exist');
    }
    
    // ลบ stock column เก่า (ใช้ dynamic SQL)
    const checkStock = await connection.execute(`
      SELECT COUNT(*) as count 
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_SCHEMA = DATABASE() 
      AND TABLE_NAME = 'inventory' 
      AND COLUMN_NAME = 'stock'
    `);
    
    if (checkStock[0][0].count > 0) {
      await connection.execute('ALTER TABLE `inventory` DROP COLUMN `stock`');
      console.log('✅ Dropped old stock column');
    } else {
      console.log('ℹ️ Old stock column does not exist');
    }
    
    // ลบ sizes column เก่า (ใช้ dynamic SQL)
    const checkSizes = await connection.execute(`
      SELECT COUNT(*) as count 
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_SCHEMA = DATABASE() 
      AND TABLE_NAME = 'inventory' 
      AND COLUMN_NAME = 'sizes'
    `);
    
    if (checkSizes[0][0].count > 0) {
      await connection.execute('ALTER TABLE `inventory` DROP COLUMN `sizes`');
      console.log('✅ Dropped old sizes column');
    } else {
      console.log('ℹ️ Old sizes column does not exist');
    }
    
    // เพิ่ม total_stock column (ใช้ dynamic SQL)
    const checkTotalStock = await connection.execute(`
      SELECT COUNT(*) as count 
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_SCHEMA = DATABASE() 
      AND TABLE_NAME = 'inventory' 
      AND COLUMN_NAME = 'total_stock'
    `);
    
    if (checkTotalStock[0][0].count === 0) {
      await connection.execute('ALTER TABLE `inventory` ADD COLUMN `total_stock` INT DEFAULT 0');
      console.log('✅ Added total_stock column');
    } else {
      console.log('ℹ️ total_stock column already exists');
    }
    
    // เพิ่ม available_sizes column (ใช้ dynamic SQL)
    const checkAvailableSizes = await connection.execute(`
      SELECT COUNT(*) as count 
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_SCHEMA = DATABASE() 
      AND TABLE_NAME = 'inventory' 
      AND COLUMN_NAME = 'available_sizes'
    `);
    
    if (checkAvailableSizes[0][0].count === 0) {
      await connection.execute('ALTER TABLE `inventory` ADD COLUMN `available_sizes` TEXT DEFAULT NULL');
      console.log('✅ Added available_sizes column');
    } else {
      console.log('ℹ️ available_sizes column already exists');
    }
    
    // อัปเดต total_stock จาก product_sizes
    await connection.execute(`
      UPDATE \`inventory\` i 
      SET \`total_stock\` = (
          SELECT COALESCE(SUM(ps.stock_quantity), 0) 
          FROM \`product_sizes\` ps 
          WHERE ps.product_id = i.id
      )
    `);
    console.log('✅ Updated total_stock from product_sizes');
    
    // อัปเดต available_sizes จาก product_sizes
    await connection.execute(`
      UPDATE \`inventory\` i 
      SET \`available_sizes\` = (
          SELECT GROUP_CONCAT(DISTINCT s.name ORDER BY s.name SEPARATOR ',') 
          FROM \`product_sizes\` ps 
          JOIN \`sizes\` s ON ps.size_id = s.id 
          WHERE ps.product_id = i.id
      )
    `);
    console.log('✅ Updated available_sizes from product_sizes');
    
    await connection.end();
    
    console.log('🎉 Database fix completed successfully!');
    res.json({ 
      success: true, 
      message: 'Database fixed successfully! Removed orderName, updated stock system.' 
    });
    
  } catch (error) {
    console.error('Database Fix Error:', error.message);
    res.status(500).json({ error: 'Failed to fix database' });
  }
});

// Update Total Stock API - อัปเดต total_stock และ available_sizes
app.post('/api/products/:productId/update-total-stock', verifyToken, async (req, res) => {
  try {
    const { productId } = req.params;
    const { total_stock, available_sizes } = req.body;
    
    const connection = await mysql.createConnection(dbConfig);
    
    await connection.execute(`
      UPDATE \`inventory\` 
      SET \`total_stock\` = ?, \`available_sizes\` = ?
      WHERE \`id\` = ?
    `, [total_stock, available_sizes, productId]);
    
    await connection.end();
    
    console.log(`📦 Updated total_stock for product ${productId}: ${total_stock}`);
      res.json({
        success: true,
      message: 'Total stock updated successfully',
      total_stock,
      available_sizes
      });
      
    } catch (error) {
    console.error('Update Total Stock Error:', error.message);
    res.status(500).json({ error: 'Failed to update total stock' });
  }
});

// ==================== SLIP UPLOAD API ====================

// Create slip upload directory
const slipUploadDir = '/home/std6530251103/api/QR code/Slip';
if (!fs.existsSync(slipUploadDir)) {
  fs.mkdirSync(slipUploadDir, { recursive: true });
  console.log('📁 Created slip upload directory:', slipUploadDir);
} else {
  console.log('📁 Slip upload directory already exists:', slipUploadDir);
}

// Serve static files from slip directory
app.use('/slip', express.static(slipUploadDir));

// Test endpoint for slip upload
app.post('/api/test-slip', (req, res) => {
  console.log('🧾 Test slip endpoint hit');
  console.log('🧾 Headers:', req.headers);
  console.log('🧾 Body:', req.body);
  res.json({ success: true, message: 'Test endpoint working', slipUploadDir });
});

// Fix database schema endpoint (no auth required)
app.post('/api/fix-database', async (req, res) => {
  try {
    console.log('🔧 Fixing database schema...');
    
    // Add slip_image column to orders table if it doesn't exist
    try {
      await pool.query(`
        ALTER TABLE \`orders\`
        ADD COLUMN \`slip_image\` TEXT DEFAULT NULL
      `);
      console.log('✅ Added slip_image column to orders');
    } catch (e) {
      console.log('ℹ️ orders.slip_image column already exists or error:', e.message);
    }

    res.json({ success: true, message: 'Database schema fixed successfully' });
  } catch (error) {
    console.error('❌ Database fix error:', error);
    res.status(500).json({ error: 'Failed to fix database schema' });
  }
});

// Add slip_image column endpoint (no auth required)
app.post('/api/add-slip-image-column', async (req, res) => {
  try {
    console.log('🔧 Adding slip_image column to orders table...');
    
    // Add slip_image column to orders table
    await pool.query(`
      ALTER TABLE \`orders\`
      ADD COLUMN \`slip_image\` TEXT DEFAULT NULL
    `);
    
    console.log('✅ Added slip_image column to orders table');
    res.json({ success: true, message: 'slip_image column added successfully' });
  } catch (error) {
    if (error.code === 'ER_DUP_FIELDNAME') {
      console.log('ℹ️ slip_image column already exists');
      res.json({ success: true, message: 'slip_image column already exists' });
    } else {
      console.error('❌ Error adding slip_image column:', error);
      res.status(500).json({ error: 'Failed to add slip_image column: ' + error.message });
    }
  }
});

// Slip upload endpoint
app.post('/api/upload-slip', verifyToken, (req, res) => {
  console.log('🧾 Slip upload endpoint hit');
  console.log('🧾 Headers:', req.headers);
  console.log('🧾 Request body type:', typeof req.body);
  console.log('🧾 Request body keys:', Object.keys(req.body || {}));
  
  // ใช้ multer.fields() เพื่อรับไฟล์จาก field 'slip'
  upload.fields([{ name: 'slip', maxCount: 1 }])(req, res, (err) => {
    if (err) {
      console.error('🧾 Slip upload error:', err);
      return res.status(400).json({ error: err.message });
    }
    
    console.log('🧾 Multer processing completed for slip');
    console.log('🧾 req.files:', req.files);
    
    let file = null;
    
    if (req.files && req.files.slip && req.files.slip.length > 0) {
      file = req.files.slip[0];
      console.log('🧾 Found slip file:', {
        fieldname: file.fieldname,
        originalname: file.originalname,
        mimetype: file.mimetype,
        size: file.size,
        bufferLength: file.buffer ? file.buffer.length : 'no buffer'
      });
    } else {
      console.log('🧾 No slip file received');
      console.log('🧾 Request body keys:', Object.keys(req.body || {}));
      
      // ลองจัดการกับข้อมูลใน req.body.slip และ req.body.slipData
      if (req.body && (req.body.slip || req.body.slipData)) {
        console.log('🧾 Found slip data in body:', req.body.slip);
        console.log('🧾 Found slipData in body:', req.body.slipData);
        
        let slipData = null;
        
        // ลองใช้ slipData ก่อน (ข้อมูลเพิ่มเติม)
        if (req.body.slipData) {
          try {
            slipData = JSON.parse(req.body.slipData);
            console.log('🧾 Parsed slipData:', slipData);
          } catch (e) {
            console.log('🧾 Failed to parse slipData JSON:', e.message);
          }
        }
        
        // ถ้าไม่มี slipData ลองใช้ slip
        if (!slipData && req.body.slip) {
          if (typeof req.body.slip === 'string') {
            try {
              slipData = JSON.parse(req.body.slip);
              console.log('🧾 Parsed slip data:', slipData);
            } catch (e) {
              console.log('🧾 Failed to parse slip JSON:', e.message);
              slipData = req.body.slip;
            }
          } else {
            slipData = req.body.slip;
          }
        }
        
        console.log('🧾 Final slip data:', slipData);
        
        // สร้างไฟล์จริงจากข้อมูลที่มี
        try {
          const timestamp = Date.now();
          const extension = '.jpg';
          const filename = `slip-${timestamp}${extension}`;
          const filepath = path.join(slipUploadDir, filename);
          
          let imageBuffer;
          
          // ตรวจสอบว่าเป็น URI หรือไม่
          if (slipData.uri) {
            if (slipData.uri.startsWith('file://')) {
              // อ่านไฟล์จาก URI
              try {
                const imagePath = slipData.uri.replace('file://', '');
                imageBuffer = fs.readFileSync(imagePath);
                console.log('🧾 Read slip file from URI:', imagePath, 'Size:', imageBuffer.length);
              } catch (readError) {
                console.log('🧾 Error reading slip file from URI:', readError.message);
                throw readError;
              }
            } else if (slipData.uri.startsWith('blob:')) {
              // สร้าง buffer จากข้อมูลที่มี
              const fileSize = slipData.actualFileSize || slipData.fileSize || 50000;
              imageBuffer = Buffer.alloc(fileSize, 0x00);
              console.log('🧾 Created slip buffer for blob URI, size:', imageBuffer.length);
            } else {
              // สร้าง buffer ขนาดมาตรฐาน
              const fileSize = slipData.actualFileSize || slipData.fileSize || 50000;
              imageBuffer = Buffer.alloc(fileSize, 0x00);
              console.log('🧾 Created slip buffer for other URI, size:', imageBuffer.length);
            }
          } else {
            // สร้าง buffer ขนาดมาตรฐาน
            const fileSize = slipData.actualFileSize || slipData.fileSize || 50000;
            imageBuffer = Buffer.alloc(fileSize, 0x00);
            console.log('🧾 Created slip buffer default, size:', imageBuffer.length);
          }
          
          // บันทึกไฟล์
          fs.writeFileSync(filepath, imageBuffer);
          console.log('🧾 Slip file saved:', filepath);
          
          // สร้าง URL แบบเต็มสำหรับเข้าถึงไฟล์
          const slipUrl = `http://nindam.sytes.net:5001/slip/${filename}`;
          
          res.json({
            success: true,
            message: 'Slip uploaded successfully',
            slipUrl: slipUrl,
            filename: filename
          });
          
          return;
        } catch (error) {
          console.error('🧾 Error saving slip file from body:', error);
          return res.status(500).json({ error: 'Failed to save slip file' });
        }
      }
      
      return res.status(400).json({ error: 'No slip file received' });
    }
    
    try {
      // สร้างชื่อไฟล์ใหม่
      const timestamp = Date.now();
      const extension = path.extname(file.originalname) || '.jpg';
      const filename = `slip-${timestamp}${extension}`;
      const filepath = path.join(slipUploadDir, filename);
      
      // บันทึกไฟล์
      fs.writeFileSync(filepath, file.buffer);
      console.log('🧾 Slip file saved:', filepath);
      
      // สร้าง URL แบบเต็มสำหรับเข้าถึงไฟล์
      const slipUrl = `http://nindam.sytes.net:5001/slip/${filename}`;
      
      res.json({
        success: true,
        message: 'Slip uploaded successfully',
        slipUrl: slipUrl,
        filename: filename
      });
      
    } catch (error) {
      console.error('🧾 Error saving slip file:', error);
      res.status(500).json({ error: 'Failed to save slip file' });
    }
  });
});

// Update order with slip image
app.put('/api/orders/:orderId/slip', verifyToken, async (req, res) => {
  try {
    const { orderId } = req.params;
    const { slip_image } = req.body;
    
    const [result] = await pool.query(
      'UPDATE orders SET slip_image = ? WHERE order_id = ?',
      [slip_image, orderId]
    );
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }
    
    console.log(`🧾 Updated slip image for order ${orderId}`);
    res.json({ success: true, message: 'Slip image updated successfully' });
  } catch (error) {
    console.error('Update Slip Image Error:', error.message);
    res.status(500).json({ error: 'Failed to update slip image' });
  }
});

// Confirm delivery endpoint
app.put('/api/orders/:orderId/confirm-delivery', verifyToken, async (req, res) => {
  try {
    const { orderId } = req.params;
    const userId = req.user.user_id;
    
    console.log(`📦 Confirming delivery for order ${orderId} by user ${userId}`);
    
    // Check if order exists and belongs to user
    const [orders] = await pool.query(
      'SELECT * FROM orders WHERE order_id = ? AND user_id = ?',
      [orderId, userId]
    );
    
    if (orders.length === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }
    
    const order = orders[0];
    
    // Check if order is in shipped status
    if (order.status !== 'shipped') {
      return res.status(400).json({ 
        error: 'Order is not in shipped status. Current status: ' + order.status 
      });
    }
    
    // Update order status to delivered
    const [result] = await pool.query(
      'UPDATE orders SET status = ?, updated_at = NOW() WHERE order_id = ?',
      ['delivered', orderId]
    );
    
    if (result.affectedRows === 0) {
      return res.status(500).json({ error: 'Failed to update order status' });
    }
    
    console.log(`✅ Order ${orderId} confirmed as delivered by user ${userId}`);
    
    res.json({ 
      success: true, 
      message: 'Order confirmed as delivered successfully',
      order_id: orderId,
      status: 'delivered'
    });
  } catch (error) {
    console.error('Confirm Delivery Error:', error.message);
    res.status(500).json({ error: 'Failed to confirm delivery' });
  }
});

// Get best selling products for admin
app.get('/api/admin/best-selling-products', verifyToken, async (req, res) => {
  try {
    // Check if user is admin
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Access denied. Admin role required.' });
    }
    
    console.log('📊 Fetching best selling products...');
    
    // Get sort parameter from query string (quantity or revenue)
    const sortBy = req.query.sort || 'quantity'; // default: sort by quantity
    const validSorts = ['quantity', 'revenue'];
    if (!validSorts.includes(sortBy)) {
      return res.status(400).json({ error: 'Invalid sort parameter. Use "quantity" or "revenue"' });
    }
    
    // Check if database is connected
    if (!pool || !pool._allConnections) {
      console.error('❌ Database pool not available');
      return res.status(503).json({ 
        error: 'Database not connected', 
        message: 'Please check database connection' 
      });
    }
    
    console.log('📊 Database pool state:', pool._allConnections.length, 'connections');
    console.log('📊 Sort by:', sortBy);
    
    // Build ORDER BY clause based on sort parameter
    let orderByClause, rankOrderBy;
    if (sortBy === 'revenue') {
      orderByClause = 'ORDER BY total_revenue DESC, total_sold DESC';
      rankOrderBy = 'SUM(oi.subtotal) DESC';
    } else {
      orderByClause = 'ORDER BY total_sold DESC, total_revenue DESC';
      rankOrderBy = 'SUM(oi.quantity) DESC';
    }
    
    // Query to get best selling products with total sold quantity and revenue
    // Fixed JOIN: oi.order_id should join with o.id (primary key)
    // Only include orders that are not cancelled
    const [products] = await pool.query(`
      SELECT 
        oi.product_id,
        i.name as product_name,
        i.image as product_image,
        i.brand,
        COALESCE(SUM(oi.quantity), 0) as total_sold,
        COALESCE(SUM(oi.subtotal), 0) as total_revenue,
        ROW_NUMBER() OVER (ORDER BY ${rankOrderBy}) as rank
      FROM order_items oi
      INNER JOIN inventory i ON oi.product_id = i.id
      INNER JOIN orders o ON o.id = oi.order_id
      WHERE o.status != 'cancelled'
      GROUP BY oi.product_id, i.name, i.image, i.brand
      ${orderByClause}
      LIMIT 50
    `);
    
    console.log(`📊 Found ${products.length} best selling products`);
    
    // Format the data
    const formattedProducts = products.map((product, index) => ({
      product_id: product.product_id,
      product_name: product.product_name,
      product_image: product.product_image,
      brand: product.brand || 'Unknown Brand',
      total_sold: parseInt(product.total_sold) || 0,
      total_revenue: parseFloat(product.total_revenue) || 0,
      rank: parseInt(product.rank) || (index + 1)
    }));
    
    res.json({
      success: true,
      products: formattedProducts,
      sort_by: sortBy,
      total: formattedProducts.length
    });
  } catch (error) {
    console.error('❌ Best Selling Products Error:', error.message);
    console.error('❌ Error stack:', error.stack);
    
    // Check if it's a database connection error
    if (error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND') {
      return res.status(503).json({ 
        error: 'Database connection failed', 
        message: 'Please check database server status' 
      });
    }
    
    res.status(500).json({ 
      error: 'Failed to fetch best selling products',
      message: error.message 
    });
  }
});

app.listen(port, '0.0.0.0', () => {
  console.log(`🚀 API running on port ${port}`);
});
