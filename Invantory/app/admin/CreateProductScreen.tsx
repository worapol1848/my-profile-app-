import React, { useState, useEffect, useCallback } from 'react';
import {
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  ScrollView,
  Alert,
  ActivityIndicator,
  Image,
  Animated,
  Dimensions,
  Modal,
} from 'react-native';
import { useRouter, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';

const API_BASE_URL = 'http://nindam.sytes.net:5001';

const CreateProductScreen = () => {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { user, token, isAdmin, logout } = useAuth();
  const [loading, setLoading] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [selectedImage, setSelectedImage] = useState<any>(null);
  
  // Toast notification state
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastType, setToastType] = useState<'success' | 'error'>('success');
  const toastAnimation = useState(new Animated.Value(-100))[0];

  // Check if user is admin
  useEffect(() => {
    if (!user || !token) {
      Alert.alert('กรุณาเข้าสู่ระบบ', 'คุณต้องเข้าสู่ระบบก่อนใช้งาน', [
        { text: 'OK', onPress: () => router.replace('/LoginScreen') }
      ]);
      return;
    }
    
    if (!isAdmin()) {
      Alert.alert('ไม่มีสิทธิ์', 'เฉพาะ Admin เท่านั้นที่สามารถเพิ่มสินค้าได้', [
        { text: 'OK', onPress: () => router.back() }
      ]);
    }
  }, [user, token]);
  
  // Toast notification functions
  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToastMessage(message);
    setToastType(type);
    setToastVisible(true);
    
    Animated.timing(toastAnimation, {
      toValue: 0,
      duration: 300,
      useNativeDriver: true,
    }).start();
    
    setTimeout(() => {
      hideToast();
    }, 3000);
  };
  
  const hideToast = () => {
    Animated.timing(toastAnimation, {
      toValue: -100,
      duration: 300,
      useNativeDriver: true,
    }).start(() => {
      setToastVisible(false);
    });
  };
  
  // Form state
  const [formData, setFormData] = useState({
    name: '',
    price: '',
    category: '',
    location: '',
    brand: '',
    productCode: '',
    image: '',
  });

  // Sizes management
  const [sizes, setSizes] = useState([]);
  const [productSizes, setProductSizes] = useState([]);
  const [showAddSizeModal, setShowAddSizeModal] = useState(false);
  const [newSizeName, setNewSizeName] = useState('');
  const [newSizeQuantity, setNewSizeQuantity] = useState('');
  
  // Edit size modal
  const [showEditSizeModal, setShowEditSizeModal] = useState(false);
  const [editingSize, setEditingSize] = useState(null);
  const [editSizeName, setEditSizeName] = useState('');
  const [editSizeQuantity, setEditSizeQuantity] = useState('');

  // Handle input change
  const handleChange = (field: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  // Fetch sizes from API
  const fetchSizes = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/sizes`);
      const data = await response.json();
      setSizes(data);
    } catch (error) {
      console.error('Error fetching sizes:', error);
    }
  };

  // Add size to product
  const addSizeToProduct = () => {
    if (!newSizeName || !newSizeQuantity) {
      Alert.alert('ข้อผิดพลาด', 'กรุณากรอกชื่อไซต์และจำนวน');
      return;
    }

    const quantity = parseInt(newSizeQuantity);
    if (isNaN(quantity) || quantity <= 0) {
      Alert.alert('ข้อผิดพลาด', 'กรุณากรอกจำนวนที่ถูกต้อง');
      return;
    }

    // Check if size already exists
    const existingSize = productSizes.find(ps => ps.size_name === newSizeName);
    if (existingSize) {
      Alert.alert('ข้อผิดพลาด', 'ไซต์นี้มีอยู่แล้ว');
      return;
    }

    const newProductSize = {
      size_name: newSizeName,
      stock_quantity: quantity,
      temp_id: Date.now() // Temporary ID for frontend
    };

    setProductSizes([...productSizes, newProductSize]);
    setNewSizeName('');
    setNewSizeQuantity('');
    setShowAddSizeModal(false);
  };

  // Remove size from product
  const removeSizeFromProduct = (tempId: number) => {
    setProductSizes(productSizes.filter(ps => ps.temp_id !== tempId));
  };

  // Edit size function
  const editSize = (productSize: any) => {
    setEditingSize(productSize);
    setEditSizeName(productSize.size_name);
    setEditSizeQuantity(productSize.stock_quantity.toString());
    setShowEditSizeModal(true);
  };

  // Save edited size
  const saveEditedSize = () => {
    if (!editSizeName || !editSizeQuantity) {
      Alert.alert('ข้อผิดพลาด', 'กรุณากรอกชื่อไซต์และจำนวน');
      return;
    }

    const quantity = parseInt(editSizeQuantity);
    if (isNaN(quantity) || quantity <= 0) {
      Alert.alert('ข้อผิดพลาด', 'กรุณากรอกจำนวนที่ถูกต้อง');
      return;
    }

    // Check if size name already exists (excluding current editing size)
    const existingSize = productSizes.find(ps => 
      ps.size_name === editSizeName && ps.temp_id !== editingSize.temp_id
    );
    if (existingSize) {
      Alert.alert('ข้อผิดพลาด', 'ไซต์นี้มีอยู่แล้ว');
      return;
    }

    // Update the size in productSizes array
    setProductSizes(productSizes.map(ps => 
      ps.temp_id === editingSize.temp_id 
        ? { ...ps, size_name: editSizeName, stock_quantity: quantity }
        : ps
    ));

    // Close modal and reset state
    setShowEditSizeModal(false);
    setEditingSize(null);
    setEditSizeName('');
    setEditSizeQuantity('');
  };

  // Create new size
  const createNewSize = async () => {
    if (!newSizeName) {
      Alert.alert('ข้อผิดพลาด', 'กรุณากรอกชื่อไซต์');
      return;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/sizes`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name: newSizeName }),
      });

      if (response.ok) {
        const data = await response.json();
        Alert.alert('สำเร็จ', 'เพิ่มไซต์ใหม่เรียบร้อยแล้ว');
        fetchSizes(); // Refresh sizes list
        setNewSizeName('');
      } else {
        const errorData = await response.json();
        Alert.alert('ข้อผิดพลาด', errorData.error || 'ไม่สามารถเพิ่มไซต์ได้');
      }
    } catch (error) {
      console.error('Error creating size:', error);
      Alert.alert('ข้อผิดพลาด', 'ไม่สามารถเพิ่มไซต์ได้');
    }
  };

  // Load sizes on component mount
  useEffect(() => {
    fetchSizes();
  }, []);

  // ใช้ useFocusEffect เพื่อรับรูปภาพที่เลือกจาก SelectImageScreen
  useFocusEffect(
    useCallback(() => {
      // ตรวจสอบข้อมูลรูปภาพจาก AsyncStorage
      const checkForSelectedImage = async () => {
        try {
          const imageDataString = await AsyncStorage.getItem('selectedImageData');
          if (imageDataString) {
            const imageData = JSON.parse(imageDataString);
            console.log('📸 CreateProductScreen - Found image data:', imageData);
            
            // ตรวจสอบว่าเป็นข้อมูลสำหรับ CreateProductScreen หรือไม่
            if (imageData.source === 'create') {
              console.log('📸 CreateProductScreen - Applying selected image');
              setFormData(prev => ({ ...prev, image: imageData.selectedImage }));
              setSelectedImage(null);
              
              // ลบข้อมูลจาก AsyncStorage หลังจากใช้งานแล้ว
              await AsyncStorage.removeItem('selectedImageData');
              console.log('📸 CreateProductScreen - Image data cleared from AsyncStorage');
            }
          }
        } catch (error) {
          console.error('CreateProductScreen - Error reading image data:', error);
        }
      };
      
      checkForSelectedImage();
    }, [])
  );

  // เลือกรูปภาพจากแกลเลอรี่และอัปโหลดทันที
  const pickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        const selectedImageAsset = result.assets[0];
        setSelectedImage(selectedImageAsset);
        console.log('📸 Image selected:', selectedImageAsset.uri);
        
        // อัปโหลดทันทีหลังจากเลือกรูปภาพ
        await uploadImageDirectly(selectedImageAsset);
      }
    } catch (error) {
      console.error('📸 Error picking image:', error);
      Alert.alert('ข้อผิดพลาด', 'ไม่สามารถเลือกรูปภาพได้');
    }
  };

  // อัปโหลดรูปภาพทันทีหลังจากเลือก
  const uploadImageDirectly = async (imageAsset: any) => {
    try {
      setUploadingImage(true);
      console.log('📸 Starting direct image upload...');

      // สร้างชื่อไฟล์ใหม่ที่ไม่ซ้ำ
      const timestamp = Date.now();
      const fileExtension = imageAsset.fileName?.split('.').pop() || 'jpg';
      const cleanFileName = `product-${timestamp}.${fileExtension}`;
      console.log('📸 New clean file name:', cleanFileName);

      const uploadFormData = new FormData();
      
      // อ่านข้อมูลรูปภาพจริงจาก URI (เหมือน EditProductScreen)
      console.log('📸 Reading image data from URI:', imageAsset.uri);
      
      let imageFile: any = null;
      
      try {
        // ลองอ่านข้อมูลรูปภาพจาก URI
        const response = await fetch(imageAsset.uri);
        const blob = await response.blob();
        console.log('📸 Blob created:', {
          size: blob.size,
          type: blob.type
        });
        
        // สร้างไฟล์จาก blob (เหมือน EditProductScreen)
        imageFile = new File([blob], cleanFileName, {
          type: imageAsset.mimeType || imageAsset.type || 'image/jpeg'
        });
        
        console.log('📸 File created:', {
          name: imageFile.name,
          size: imageFile.size,
          type: imageFile.type
        });
        
        // ส่งไฟล์จริง
        uploadFormData.append('image', imageFile);
        
        // ส่งข้อมูลเพิ่มเติม
        uploadFormData.append('imageData', JSON.stringify({
          uri: imageAsset.uri,
          type: imageAsset.mimeType || imageAsset.type || 'image/jpeg',
          name: cleanFileName,
          fileSize: imageAsset.fileSize,
          width: imageAsset.width,
          height: imageAsset.height,
          actualFileSize: imageFile.size
        }));
        
      } catch (error) {
        console.error('📸 Error reading image data:', error);
        
        // Fallback: ใช้วิธีเดิม
        imageFile = {
          uri: imageAsset.uri,
          type: imageAsset.mimeType || imageAsset.type || 'image/jpeg',
          name: cleanFileName,
        };
        
        uploadFormData.append('image', imageFile as any);
        uploadFormData.append('imageData', JSON.stringify({
          uri: imageAsset.uri,
          type: imageAsset.mimeType || imageAsset.type || 'image/jpeg',
          name: cleanFileName,
          fileSize: imageAsset.fileSize,
          width: imageAsset.width,
          height: imageAsset.height
        }));
      }
      
      console.log('📸 Image asset details:', {
        uri: imageAsset.uri,
        mimeType: imageAsset.mimeType,
        type: imageAsset.type,
        fileName: imageAsset.fileName,
        fileSize: imageAsset.fileSize,
        width: imageAsset.width,
        height: imageAsset.height
      });
      
      console.log('📸 FormData created, sending request to:', `${API_BASE_URL}/api/simple-upload`);
      console.log('📸 Image file details:', {
        uri: imageFile.uri,
        type: imageFile.type,
        name: imageFile.name
      });

      const response = await fetch(`${API_BASE_URL}/api/simple-upload`, {
        method: 'POST',
        body: uploadFormData,
      });

      console.log('📸 Upload response status:', response.status);
      console.log('📸 Upload response headers:', response.headers);
      console.log('📸 Upload response ok:', response.ok);

      if (response.status === 401) {
        const err = await response.json().catch(() => ({}));
        if (err.expired || err.message?.includes('expired')) {
          Alert.alert('Token หมดอายุ', 'กรุณาเข้าสู่ระบบใหม่', [
            { text: 'OK', onPress: () => router.replace('/LoginScreen') }
          ]);
          return;
        }
        throw new Error('ไม่มีสิทธิ์อัปโหลดรูปภาพ');
      }

      const data = await response.json();
      console.log('📸 Upload response data:', data);
      console.log('📸 Response status:', response.status);
      console.log('📸 Response ok:', response.ok);
      console.log('📸 Data success:', data.success);
      console.log('📸 Data error:', data.error);

      if (response.ok && data.success) {
        // อัพเดต formData ด้วยรูปภาพใหม่
        const imageUrl = data.imageUrl;
        console.log('📸 Image URL from server:', imageUrl);
        console.log('📸 Full response data:', JSON.stringify(data, null, 2));
        
        // อัปเดต formData ด้วย URL ที่ได้จาก server
        setFormData(prev => {
          const updated = {
            ...prev,
            image: imageUrl
          };
          console.log('📸 Updated formData.image:', updated.image);
          console.log('📸 Full updated formData:', updated);
          return updated;
        });
        
        // ไม่ลบ selectedImage ทันที - ให้แสดงรูปภาพจาก formData.image ก่อน
        // แล้วค่อยลบ selectedImage เมื่อแน่ใจว่า formData.image โหลดสำเร็จแล้ว
        setTimeout(() => {
          setSelectedImage(null);
          console.log('📸 Cleared selectedImage after formData.image update');
        }, 500);
        
        showToast('อัปโหลดรูปภาพเรียบร้อยแล้ว', 'success');
        console.log('✅ Image uploaded successfully. URL:', imageUrl);
        console.log('✅ formData.image should now be:', imageUrl);
      } else {
        throw new Error(data.error || 'ไม่ได้รับ URL รูปภาพจาก server');
      }
    } catch (error: any) {
      console.error('📸 Upload error:', error);
      showToast(`เกิดข้อผิดพลาดในการอัปโหลด: ${error.message}`, 'error');
    } finally {
      setUploadingImage(false);
    }
  };

  // อัปโหลดรูปภาพไปยัง server
  const uploadImage = async () => {
    if (!selectedImage) {
      Alert.alert('⚠️ ข้อผิดพลาด', 'กรุณาเลือกรูปภาพก่อน');
      return;
    }

    // ใช้ uploadImageDirectly แทน
    await uploadImageDirectly(selectedImage);
  };

  // Create product function
  const createProduct = async () => {
    console.log('🚀 ===== CREATE PRODUCT FUNCTION CALLED =====');
    console.log('🚀 Form data:', formData);
    console.log('🚀 Product sizes:', productSizes);
    console.log('🚀 Token available:', !!token);
    console.log('🚀 Loading state:', loading);
    
    // Validation
    if (!formData.name || formData.name.trim() === '') {
      console.log('🚀 Validation failed: Missing product name');
      Alert.alert('⚠️ ข้อผิดพลาด', 'กรุณากรอกชื่อสินค้า');
      return;
    }

    if (productSizes.length === 0) {
      console.log('🚀 Validation failed: No sizes added');
      Alert.alert('⚠️ ข้อผิดพลาด', 'กรุณาเพิ่มไซต์และสต็อกอย่างน้อย 1 ไซต์');
      return;
    }
    
    console.log('🚀 Validation passed, setting loading to true');
    setLoading(true);

    try {
      // คำนวณ total_stock และ available_sizes
      const totalStock = productSizes.reduce((sum, ps) => sum + ps.stock_quantity, 0);
      const availableSizes = productSizes.map(ps => ps.size_name).join(',');
      
      // เตรียมข้อมูลไซต์สำหรับส่งไปยัง API
      // ส่งทั้ง size_id (ถ้ามี) และ size_name (ถ้ายังไม่มี size_id)
      const sizeDetails = productSizes.map(ps => {
        const size = sizes.find(s => s.name === ps.size_name);
        if (size) {
          return {
            size_id: size.id,
            stock_quantity: ps.stock_quantity
          };
        } else {
          // ถ้ายังไม่มี size_id ให้ส่ง size_name แทน และให้ server สร้างใหม่
          return {
            size_name: ps.size_name,
            stock_quantity: ps.stock_quantity
          };
        }
      });
      
      console.log('🚀 Size details prepared:', sizeDetails);
      console.log('🚀 Available sizes:', sizes.map(s => ({ id: s.id, name: s.name })));
      
      // Prepare product data
      const product = {
        name: formData.name.trim(),
        price: parseFloat(formData.price) || 0,
        category: formData.category?.trim() || null,
        location: formData.location?.trim() || null,
        image: formData.image?.trim() || null,
        status: 'Active',
        brand: formData.brand?.trim() || null,
        productCode: formData.productCode?.trim() || null,
        total_stock: totalStock,
        available_sizes: availableSizes,
        sizeDetails: sizeDetails
      };

      console.log('🚀 Product data to send:', product);
      console.log('🚀 FormData.image:', formData.image);
      console.log('🚀 Product.image:', product.image);
      console.log('🚀 SelectedImage:', selectedImage);
      console.log('🚀 Total stock:', totalStock);
      console.log('🚀 Available sizes:', availableSizes);
      console.log('🚀 Size details:', sizeDetails);
      console.log('🚀 API URL:', `${API_BASE_URL}/api/products`);
      console.log('🚀 Sending API request...');
      
      // Validation: ตรวจสอบว่ากำลังอัปโหลดรูปภาพอยู่หรือไม่
      if (uploadingImage) {
        console.log('⚠️ Warning: Image is still uploading');
        Alert.alert('⚠️ คำเตือน', 'กรุณารอให้การอัปโหลดรูปภาพเสร็จสิ้นก่อนบันทึกสินค้า');
        setLoading(false);
        return;
      }
      
      // Validation: ตรวจสอบว่ามีรูปภาพหรือไม่ (ถ้า selectedImage ยังอยู่แต่ยังไม่ได้อัปโหลด)
      // แต่ถ้าไม่มี selectedImage และไม่มี formData.image ก็ให้บันทึกได้ (ไม่มีรูปภาพ)
      if (selectedImage && (!formData.image || formData.image.trim() === '')) {
        console.log('⚠️ Warning: Selected image exists but formData.image is empty');
        Alert.alert('⚠️ คำเตือน', 'กรุณารอให้การอัปโหลดรูปภาพเสร็จสิ้นก่อนบันทึกสินค้า');
        setLoading(false);
        return;
      }

      // Send POST request with JWT token
      const res = await fetch(`${API_BASE_URL}/api/products`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(product),
      });

      console.log('🚀 Response status:', res.status);
      console.log('🚀 Response headers:', Object.fromEntries(res.headers.entries()));

      if (res.status === 401) {
        const err = await res.json().catch(() => ({}));
        if (err.expired) {
          Alert.alert('🔒 Token หมดอายุ', 'กรุณาเข้าสู่ระบบใหม่', [
            { text: 'ตกลง', onPress: async () => {
              await logout();
              router.replace('/LoginScreen');
            }}
          ]);
          return;
        }
      }

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        console.log('🚀 ===== CREATE PRODUCT FAILED =====');
        console.log('🚀 Response status:', res.status);
        console.log('🚀 Error response:', err);
        console.log('🚀 ===== END FAILED =====');
        throw new Error(err.error || 'ไม่สามารถสร้างสินค้าได้');
      }

      const data = await res.json();
      console.log('🚀 ===== CREATE PRODUCT SUCCESS =====');
      console.log('🚀 Response data:', data);
      console.log('🚀 ===== END SUCCESS =====');
      
      console.log('📦 Created product successfully!');
      console.log('📦 Response data:', data);
      
      // เด้งไปหน้าสินค้าพร้อมส่งข้อความ toast และ refresh
      console.log('🚀 ===== NAVIGATING TO PRODUCTS SCREEN =====');
      router.push('/admin/ProductsScreen?toast=เพิ่มสินค้าสำเร็จแล้ว!&type=success&from=create&refresh=true');
      console.log('🚀 ===== NAVIGATION COMPLETE =====');

    } catch (err: any) {
      console.log('🚀 ===== ERROR IN CREATE PRODUCT =====');
      console.log('🚀 Error:', err);
      console.log('🚀 Error message:', err.message);
      console.log('🚀 ===== END ERROR =====');
      showToast(err.message || 'ไม่สามารถสร้างสินค้าได้', 'error');
    } finally {
      console.log('🚀 Setting loading to false');
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Create New Product</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView style={styles.formContainer} showsVerticalScrollIndicator={false}>
        {/* Product Name */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Product Name *</Text>
          <TextInput
            style={styles.input}
            placeholder="Product Name"
            placeholderTextColor="#999"
            value={formData.name}
            onChangeText={(text) => handleChange('name', text)}
          />
        </View>

        {/* Price */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Price *</Text>
          <TextInput
            style={styles.input}
            placeholder="0.00"
            placeholderTextColor="#999"
            keyboardType="numeric"
            value={formData.price}
            onChangeText={(text) => handleChange('price', text)}
          />
        </View>

        {/* Category */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Category *</Text>
          <TextInput
            style={styles.input}
            placeholder="Category"
            placeholderTextColor="#999"
            value={formData.category}
            onChangeText={(text) => handleChange('category', text)}
          />
        </View>

        {/* Location */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Location</Text>
          <TextInput
            style={styles.input}
            placeholder="Location"
            placeholderTextColor="#999"
            value={formData.location}
            onChangeText={(text) => handleChange('location', text)}
          />
        </View>

        {/* Brand */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Brand *</Text>
          <TextInput
            style={styles.input}
            placeholder="Brand"
            placeholderTextColor="#999"
            value={formData.brand}
            onChangeText={(text) => handleChange('brand', text)}
          />
        </View>

        {/* Product Code */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Product Code</Text>
          <TextInput
            style={styles.input}
            placeholder="Product Code"
            placeholderTextColor="#999"
            value={formData.productCode}
            onChangeText={(text) => handleChange('productCode', text)}
          />
        </View>

        {/* Sizes Management */}
        <View style={styles.inputGroup}>
          <View style={styles.sizesHeader}>
            <Text style={styles.label}>Sizes & Stock *</Text>
            <TouchableOpacity 
              style={styles.addSizeButton}
              onPress={() => setShowAddSizeModal(true)}
            >
              <Ionicons name="add" size={16} color="#8B5CF6" />
              <Text style={styles.addSizeButtonText}>Add Size</Text>
            </TouchableOpacity>
          </View>

          {productSizes.length === 0 ? (
            <View style={styles.emptySizes}>
              <Text style={styles.emptySizesText}>ยังไม่มีไซต์</Text>
              <Text style={styles.emptySizesSubtext}>กดปุ่ม "Add Size" เพื่อเพิ่มไซต์และสต็อก</Text>
            </View>
          ) : (
            <View style={styles.sizesList}>
              {productSizes.map((productSize) => (
                <View key={productSize.temp_id} style={styles.sizeItem}>
                  <View style={styles.sizeInfo}>
                    <Text style={styles.sizeName}>{productSize.size_name}</Text>
                    <Text style={styles.sizeQuantity}>Stock: {productSize.stock_quantity}</Text>
                  </View>
                  <View style={styles.sizeActions}>
                    <TouchableOpacity 
                      style={styles.editSizeButton}
                      onPress={() => editSize(productSize)}
                    >
                      <Ionicons name="pencil" size={16} color="#3b82f6" />
                    </TouchableOpacity>
                    <TouchableOpacity 
                      style={styles.removeSizeButton}
                      onPress={() => removeSizeFromProduct(productSize.temp_id)}
                    >
                      <Ionicons name="trash" size={16} color="#ef4444" />
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Image Upload Section */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>รูปภาพสินค้า</Text>
          
          {/* แสดงรูปภาพที่อัปโหลดสำเร็จแล้ว (แสดงก่อน ถ้ามี formData.image และไม่ใช่ระหว่างอัปโหลด) */}
          {formData.image && formData.image.trim() !== '' && !uploadingImage && (
            <View style={styles.currentImageContainer}>
              <Image 
                key={formData.image} // เพิ่ม key เพื่อให้ re-render เมื่อ URL เปลี่ยน
                source={{ uri: formData.image }} 
                style={styles.currentImage}
                resizeMode="cover"
                onError={(e) => {
                  console.error('📸 Error loading formData image:', e.nativeEvent.error);
                  console.error('📸 Image URL:', formData.image);
                }}
                onLoad={() => {
                  console.log('📸 FormData image loaded successfully:', formData.image);
                }}
              />
              <Text style={styles.currentImageText}>รูปภาพปัจจุบัน</Text>
            </View>
          )}
          
          {/* แสดงรูปภาพที่เลือกใหม่ (แสดงเมื่อยังไม่มีการอัปโหลด หรือระหว่างอัปโหลด) */}
          {selectedImage && (!formData.image || formData.image.trim() === '' || uploadingImage) && (
            <View style={styles.selectedImageContainer}>
              <Image 
                source={{ uri: selectedImage.uri }} 
                style={styles.selectedImage}
                resizeMode="cover"
                onError={(e) => {
                  console.error('📸 Error loading selected image:', e.nativeEvent.error);
                }}
                onLoad={() => {
                  console.log('📸 Selected image loaded successfully');
                }}
              />
              <Text style={styles.selectedImageText}>รูปภาพใหม่ที่เลือก</Text>
              {uploadingImage && (
                <View style={styles.uploadingOverlay}>
                  <ActivityIndicator size="large" color="#8B5CF6" />
                  <Text style={styles.uploadingText}>กำลังอัปโหลด...</Text>
                </View>
              )}
            </View>
          )}
          
          {/* แสดงข้อความเมื่อยังไม่มีรูปภาพ */}
          {!selectedImage && (!formData.image || formData.image.trim() === '') && (
            <View style={styles.noImageContainer}>
              <Ionicons name="image-outline" size={48} color="#999" />
              <Text style={styles.noImageText}>ยังไม่มีรูปภาพ</Text>
              <Text style={styles.noImageSubtext}>กรุณาเลือกรูปภาพจากเครื่องหรือเลือกรูปภาพที่มีอยู่</Text>
            </View>
          )}
          
           {/* ปุ่มเลือกรูปภาพ */}
           <TouchableOpacity 
             style={styles.imageButton}
             onPress={() => router.push('/admin/SelectImageScreen?source=create')}
             disabled={uploadingImage}
           >
             <Text style={styles.imageButtonText}>
               {selectedImage || formData.image ? '🔄 เปลี่ยนรูปภาพ' : '📸 เลือกรูปภาพที่มีอยู่'}
             </Text>
           </TouchableOpacity>
           
           {/* ปุ่มเลือกรูปภาพจากเครื่อง */}
           <TouchableOpacity 
             style={[styles.imageButton, uploadingImage && styles.uploadButtonDisabled]}
             onPress={pickImage}
             disabled={uploadingImage}
           >
             {uploadingImage ? (
               <ActivityIndicator color="#8B5CF6" />
             ) : (
               <Text style={styles.imageButtonText}>
                 📱 เลือกรูปภาพจากเครื่อง
               </Text>
             )}
           </TouchableOpacity>
          
        </View>

        {/* Save Button */}
        <TouchableOpacity
          style={[styles.saveButton, loading && styles.saveButtonDisabled]}
          onPress={() => {
            console.log('🚀 ===== SAVE PRODUCT BUTTON PRESSED =====');
            console.log('🚀 Loading state:', loading);
            console.log('🚀 Token available:', !!token);
            console.log('🚀 Form data:', formData);
            console.log('🚀 User:', user?.username, user?.role);
            console.log('🚀 Is admin:', isAdmin());
            console.log('🚀 ===== CALLING createProduct =====');
            createProduct();
          }}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text style={styles.saveButtonText}>Add Product</Text>
          )}
        </TouchableOpacity>

        <View style={styles.bottomSpace} />
      </ScrollView>
      
      {/* Toast Notification */}
      {toastVisible && (
        <Animated.View 
          style={[
            styles.toast,
            {
              backgroundColor: toastType === 'success' ? '#4CAF50' : '#F44336',
              transform: [{ translateY: toastAnimation }],
            }
          ]}
        >
          <Text style={styles.toastText}>{toastMessage}</Text>
        </Animated.View>
      )}

      {/* Add Size Modal */}
      <Modal
        visible={showAddSizeModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowAddSizeModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Size</Text>
              <TouchableOpacity 
                onPress={() => setShowAddSizeModal(false)}
                style={styles.closeButton}
              >
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>
            
            <View style={styles.modalContent}>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Size Name</Text>
                <TextInput
                  style={styles.textInput}
                  value={newSizeName}
                  onChangeText={setNewSizeName}
                  placeholder="e.g. S, M, L, 39, 40"
                  placeholderTextColor="#999"
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Stock Quantity</Text>
                <TextInput
                  style={styles.textInput}
                  value={newSizeQuantity}
                  onChangeText={setNewSizeQuantity}
                  placeholder="Enter quantity"
                  placeholderTextColor="#999"
                  keyboardType="numeric"
                />
              </View>

              <View style={styles.modalActions}>
                <TouchableOpacity 
                  style={styles.cancelButton}
                  onPress={() => setShowAddSizeModal(false)}
                >
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>
                
                <TouchableOpacity 
                  style={styles.confirmButton}
                  onPress={addSizeToProduct}
                >
                  <Text style={styles.confirmButtonText}>Add</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </Modal>

      {/* Edit Size Modal */}
      <Modal
        visible={showEditSizeModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowEditSizeModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Edit Size</Text>
              <TouchableOpacity 
                onPress={() => setShowEditSizeModal(false)}
                style={styles.closeButton}
              >
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>
            
            <View style={styles.modalContent}>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Size Name</Text>
                <TextInput
                  style={styles.textInput}
                  value={editSizeName}
                  onChangeText={setEditSizeName}
                  placeholder="e.g. S, M, L, 39, 40"
                  placeholderTextColor="#999"
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Stock Quantity</Text>
                <TextInput
                  style={styles.textInput}
                  value={editSizeQuantity}
                  onChangeText={setEditSizeQuantity}
                  placeholder="Enter quantity"
                  placeholderTextColor="#999"
                  keyboardType="numeric"
                />
              </View>

              <View style={styles.modalActions}>
                <TouchableOpacity 
                  style={styles.cancelButton}
                  onPress={() => setShowEditSizeModal(false)}
                >
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>
                
                <TouchableOpacity 
                  style={styles.confirmButton}
                  onPress={saveEditedSize}
                >
                  <Text style={styles.confirmButtonText}>Save</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f8f8',
  },

  // Header Styles
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },

  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },

  backIcon: {
    fontSize: 24,
    color: '#8B5CF6',
    fontWeight: 'bold',
  },

  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },

  placeholder: {
    width: 40,
  },

  // Form Styles
  formContainer: {
    flex: 1,
    padding: 20,
  },

  inputGroup: {
    marginBottom: 20,
  },

  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },

  input: {
    backgroundColor: 'white',
    borderRadius: 8,
    paddingHorizontal: 15,
    paddingVertical: 12,
    fontSize: 16,
    color: '#333',
    borderWidth: 1,
    borderColor: '#e9ecef',
  },

  // Save Button
  saveButton: {
    backgroundColor: '#8B5CF6',
    borderRadius: 8,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },

  saveButtonDisabled: {
    backgroundColor: '#b8a3d8',
  },

  saveButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },

  bottomSpace: {
    height: 40,
  },

  // Image Upload Styles
  currentImageContainer: {
    marginBottom: 15,
    alignItems: 'center',
    position: 'relative',
  },
  currentImage: {
    width: 200,
    height: 200,
    borderRadius: 8,
    marginBottom: 5,
    backgroundColor: '#f0f0f0',
  },
  currentImageText: {
    fontSize: 12,
    color: '#666',
  },
  selectedImageContainer: {
    marginBottom: 15,
    alignItems: 'center',
    position: 'relative',
  },
  selectedImage: {
    width: 200,
    height: 200,
    borderRadius: 8,
    marginBottom: 5,
    borderWidth: 2,
    borderColor: '#8B5CF6',
    backgroundColor: '#f0f0f0',
  },
  selectedImageText: {
    fontSize: 12,
    color: '#8B5CF6',
    fontWeight: '600',
  },
  uploadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
  },
  uploadingText: {
    marginTop: 8,
    fontSize: 12,
    color: '#8B5CF6',
    fontWeight: '600',
  },
  noImageContainer: {
    marginBottom: 15,
    alignItems: 'center',
    paddingVertical: 30,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e9ecef',
    borderStyle: 'dashed',
  },
  noImageText: {
    fontSize: 14,
    color: '#666',
    marginTop: 8,
    fontWeight: '600',
  },
  noImageSubtext: {
    fontSize: 12,
    color: '#999',
    marginTop: 4,
    textAlign: 'center',
    paddingHorizontal: 20,
  },
  imageButton: {
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e9ecef',
    marginBottom: 10,
  },
  imageButtonText: {
    fontSize: 14,
    color: '#333',
    fontWeight: '500',
  },
  uploadButton: {
    backgroundColor: '#28a745',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    marginBottom: 15,
  },
  uploadButtonDisabled: {
    backgroundColor: '#6c757d',
  },
  uploadButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  toast: {
    position: 'absolute',
    top: 50,
    left: 20,
    right: 20,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
    zIndex: 1000,
  },
  toastText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },

  // Sizes Management Styles
  sizesHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  addSizeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#8B5CF6',
  },
  addSizeButtonText: {
    marginLeft: 4,
    fontSize: 12,
    fontWeight: '600',
    color: '#8B5CF6',
  },
  emptySizes: {
    backgroundColor: 'white',
    borderRadius: 8,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  emptySizesText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 5,
  },
  emptySizesSubtext: {
    fontSize: 12,
    color: '#999',
    textAlign: 'center',
  },
  sizesList: {
    backgroundColor: 'white',
    borderRadius: 8,
    padding: 15,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  sizeItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  sizeInfo: {
    flex: 1,
  },
  sizeName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  sizeQuantity: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
  sizeActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  editSizeButton: {
    padding: 5,
  },
  removeSizeButton: {
    padding: 5,
  },

  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContainer: {
    backgroundColor: 'white',
    borderRadius: 20,
    width: '90%',
    maxWidth: 400,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  closeButton: {
    padding: 5,
  },
  modalContent: {
    padding: 20,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  textInput: {
    backgroundColor: 'white',
    borderRadius: 8,
    paddingHorizontal: 15,
    paddingVertical: 12,
    fontSize: 16,
    color: '#333',
    borderWidth: 1,
    borderColor: '#e9ecef',
    marginBottom: 15,
  },
  modalActions: {
    flexDirection: 'row',
    marginTop: 10,
    gap: 10,
  },
  cancelButton: {
    flex: 1,
    backgroundColor: '#f3f4f6',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#666',
  },
  confirmButton: {
    flex: 1,
    backgroundColor: '#8B5CF6',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  confirmButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white',
  },
});

export default CreateProductScreen;

