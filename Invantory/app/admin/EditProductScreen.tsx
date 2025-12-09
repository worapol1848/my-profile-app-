import React, { useState, useEffect, useCallback } from 'react';
import {
  SafeAreaView,
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Alert,
  Image,
  Switch,
  ActivityIndicator,
  Animated,
  Dimensions,
  Modal,
} from 'react-native';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';

const API_BASE_URL = 'http://nindam.sytes.net:5001';
import { Ionicons } from '@expo/vector-icons';

interface Product {
  id: number;
  name: string;
  description: string;
  price: number;
  total_stock: number;
  category: string;
  brand: string;
  productCode: string;
  available_sizes: string;
  sizes_detail: Array<{
    id: number;
    size_name: string;
    stock_quantity: number;
  }>;
  location: string;
  image: string;
  status: string;
  lastUpdate: string;
  user_id: number;
}

const EditProductScreen = () => {
  const router = useRouter();
  const { token, logout, user, isAdmin } = useAuth();
  const searchParams = useLocalSearchParams();
  const productId = searchParams?.productId;
  
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [selectedImage, setSelectedImage] = useState<any>(null);
  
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
  
  // Error modal
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  
  // Show error modal function
  const displayErrorModal = (message: string) => {
    setErrorMessage(message);
    setShowErrorModal(true);
  };
  
  // Toast notification state
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastType, setToastType] = useState<'success' | 'error'>('success');
  const toastAnimation = useState(new Animated.Value(-100))[0];
  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const [hasSelectedImage, setHasSelectedImage] = useState(false);
  
  // Form fields
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState('');
  const [brand, setBrand] = useState('');
  const [productCode, setProductCode] = useState('');
  const [location, setLocation] = useState('');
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

  // Fetch sizes from API
  const fetchSizes = async () => {
    try {
      console.log('📏 Fetching sizes from API...');
      const response = await fetch(`${API_BASE_URL}/api/sizes`);
      console.log('📏 Sizes response status:', response.status);
      
      if (!response.ok) {
        console.log('📏 Error fetching sizes:', response.status, response.statusText);
        const errorText = await response.text();
        console.log('📏 Error response:', errorText);
        displayErrorModal(`ไม่สามารถโหลดข้อมูลไซต์ได้ (${response.status})`);
        return;
      }
      
      const data = await response.json();
      console.log('📏 Sizes data:', data);
      setSizes(data);
    } catch (error) {
      console.error('Error fetching sizes:', error);
      displayErrorModal('เกิดข้อผิดพลาดในการโหลดข้อมูลไซต์');
    }
  };

  // Add size to product
  const addSizeToProduct = () => {
    if (!newSizeName || !newSizeQuantity) {
      displayErrorModal('กรุณากรอกชื่อไซต์และจำนวน');
      return;
    }

    const quantity = parseInt(newSizeQuantity);
    if (isNaN(quantity) || quantity <= 0) {
      displayErrorModal('กรุณากรอกจำนวนที่ถูกต้อง');
      return;
    }

    // Check if size already exists
    const existingSize = productSizes.find(ps => ps.size_name === newSizeName);
    if (existingSize) {
      displayErrorModal('ไซต์นี้มีอยู่แล้ว');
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
      displayErrorModal('กรุณากรอกชื่อไซต์และจำนวน');
      return;
    }

    const quantity = parseInt(editSizeQuantity);
    if (isNaN(quantity) || quantity <= 0) {
      displayErrorModal('กรุณากรอกจำนวนที่ถูกต้อง');
      return;
    }

    // Check if size name already exists (excluding current editing size)
    const existingSize = productSizes.find(ps => 
      ps.size_name === editSizeName && ps.temp_id !== editingSize.temp_id
    );
    if (existingSize) {
      displayErrorModal('ไซต์นี้มีอยู่แล้ว');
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

  useEffect(() => {
    if (productId && isInitialLoad) {
      fetchProduct();
      fetchSizes();
      setIsInitialLoad(false);
    }
  }, [productId, isInitialLoad]);

  const fetchProduct = async () => {
    try {
      setLoading(true);
      console.log('📦 fetchProduct called - isInitialLoad:', isInitialLoad);
      
      const response = await fetch(`${API_BASE_URL}/api/products/${productId}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        console.log('📦 Product data from API:', data.product);
        
        // อัปเดต product state เสมอ (เพื่อให้ได้รูปภาพล่าสุด)
        setProduct(data.product);
        
        // Set form fields เฉพาะเมื่อเป็น initial load เท่านั้น
        if (isInitialLoad) {
          console.log('📦 Initial load - Setting form fields from database');
          console.log('📦 Database values:', { name: data.product.name, total_stock: data.product.total_stock, price: data.product.price });
          setName(data.product.name || '');
          setDescription(data.product.description || '');
          setPrice(data.product.price?.toString() || '');
          setCategory(data.product.category || '');
          setBrand(data.product.brand || '');
          setProductCode(data.product.productCode || '');
          setLocation(data.product.location || '');
          
          // Set sizes detail
          if (data.product.sizes_detail && data.product.sizes_detail.length > 0) {
            const sizesWithTempId = data.product.sizes_detail.map((size: any) => ({
              ...size,
              temp_id: Date.now() + Math.random() // Add temporary ID
            }));
            setProductSizes(sizesWithTempId);
          }
        } else {
          console.log('📦 Not initial load or has selected image - Preserving current form data');
          console.log('📦 Current form values:', { name, price });
          console.log('📦 hasSelectedImage:', hasSelectedImage);
        }
      } else {
        console.log('📦 Product not found or error response');
        console.log('📦 Response status:', response.status);
        console.log('📦 Response statusText:', response.statusText);
        const errorText = await response.text();
        console.log('📦 Error response:', errorText);
        displayErrorModal(`ไม่สามารถโหลดข้อมูลสินค้าได้ (${response.status})`);
        return;
      }
    } catch (error) {
      console.error('Error fetching product:', error);
      displayErrorModal('เกิดข้อผิดพลาดในการโหลดข้อมูลสินค้า');
      return;
    } finally {
      setLoading(false);
    }
  };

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
       displayErrorModal('ไม่สามารถเลือกรูปภาพได้');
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
       
       // อ่านข้อมูลรูปภาพจริงจาก URI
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
         
         // สร้างไฟล์จาก blob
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
       console.log('📸 FormData entries:', Array.from(uploadFormData.entries()));
       console.log('📸 FormData size:', uploadFormData.getParts ? uploadFormData.getParts().length : 'unknown');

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
           displayErrorModal('Token หมดอายุ กรุณาเข้าสู่ระบบใหม่');
           setTimeout(async () => {
             await logout();
             router.replace('/LoginScreen');
           }, 2000);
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
         // อัพเดต product state ด้วยรูปภาพใหม่
         const imageUrl = data.imageUrl;
         console.log('📸 Image URL from server:', imageUrl);
         console.log('📸 Image URL validation:', {
           hasUrl: !!imageUrl,
           urlLength: imageUrl?.length,
           urlStartsWith: imageUrl?.startsWith('http')
         });
         
         setProduct(prev => {
           const updatedProduct = prev ? { ...prev, image: imageUrl } : null;
           console.log('📸 Updated product with image:', updatedProduct?.image);
           return updatedProduct;
         });
         
         // อัปเดต selectedImage ด้วยรูปภาพใหม่ด้วย
         setSelectedImage(imageUrl);
         console.log('📸 Selected image updated to:', imageUrl);
         
         showToast('อัปโหลดรูปภาพเรียบร้อยแล้ว', 'success');
         console.log('✅ Image uploaded successfully. URL:', imageUrl);
       } else {
         console.log('📸 Upload failed - Response not ok or data.success is false');
         console.log('📸 Response status:', response.status);
         console.log('📸 Data success:', data.success);
         console.log('📸 Data error:', data.error);
         throw new Error(data.error || 'อัปโหลดรูปภาพไม่สำเร็จ');
       }
     } catch (error: any) {
       console.error('📸 Upload error:', error);
       console.error('📸 Error message:', error.message);
       console.error('📸 Error stack:', error.stack);
       showToast(`เกิดข้อผิดพลาดในการอัปโหลด: ${error.message}`, 'error');
     } finally {
       setUploadingImage(false);
    }
  };

  // อัปโหลดรูปภาพไปยัง server
  const uploadImage = async () => {
    if (!selectedImage) {
      displayErrorModal('กรุณาเลือกรูปภาพก่อน');
      return;
    }

    try {
      setUploadingImage(true);
      console.log('📸 Starting image upload...');

      // สร้างชื่อไฟล์ใหม่ที่ไม่ซ้ำ
      const timestamp = Date.now();
      const fileExtension = selectedImage.fileName?.split('.').pop() || 'jpg';
      const cleanFileName = `product-${timestamp}.${fileExtension}`;
      console.log('📸 New clean file name:', cleanFileName);

      const uploadFormData = new FormData();
      
      // สำหรับ React Native ต้องใช้ format นี้ - ใช้ตัวแปรแยก
      const imageFile = {
        uri: selectedImage.uri,
        type: selectedImage.mimeType || selectedImage.type || 'image/jpeg',
        name: cleanFileName,
      };
      
      uploadFormData.append('image', imageFile as any);
      
      console.log('📸 Selected image details:', {
        uri: selectedImage.uri,
        type: selectedImage.mimeType || selectedImage.type || 'image/jpeg',
        name: cleanFileName,
      });
      
      console.log('📸 FormData created, sending request to:', `${API_BASE_URL}/api/simple-upload`);

      const response = await fetch(`${API_BASE_URL}/api/simple-upload`, {
        method: 'POST',
        body: uploadFormData,
      });

      console.log('📸 Upload response status:', response.status);

      if (response.status === 401) {
        const err = await response.json().catch(() => ({}));
        if (err.expired) {
          Alert.alert('🔒 Token หมดอายุ', 'กรุณาเข้าสู่ระบบใหม่', [
            { text: 'ตกลง', onPress: async () => {
              await logout();
              router.replace('/LoginScreen');
            }}
          ]);
          return;
        }
        throw new Error('ไม่มีสิทธิ์อัปโหลดรูปภาพ');
      }

      const data = await response.json();
      console.log('📸 Upload response data:', data);

      if (response.ok && data.success) {
        // อัพเดต product state ด้วยรูปภาพใหม่
        const imageUrl = data.imageUrl;
        console.log('📸 Image URL from server:', imageUrl);
        console.log('📸 Image URL type:', typeof imageUrl);
        console.log('📸 Image URL length:', imageUrl ? imageUrl.length : 'null');
        
        setProduct(prev => {
          const updatedProduct = prev ? { ...prev, image: imageUrl } : null;
          console.log('📸 Updated product with image:', updatedProduct?.image);
          return updatedProduct;
        });
        setSelectedImage(null);
        
        Alert.alert(
          '✅ สำเร็จ!', 
          `อัปโหลดรูปภาพเรียบร้อยแล้ว`,
          [{ text: 'ตกลง' }]
        );
        
        console.log('✅ Image uploaded successfully. URL:', imageUrl);
      } else {
        throw new Error(data.error || 'อัปโหลดรูปภาพไม่สำเร็จ');
      }
    } catch (error: any) {
      console.error('📸 Upload error:', error);
      Alert.alert('❌ ข้อผิดพลาด', error.message || 'ไม่สามารถอัปโหลดรูปภาพได้');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSave = async () => {
    if (saving) return;

    console.log('💾 Save button pressed');
    console.log('💾 Product ID:', productId);
    console.log('💾 Token available:', token ? 'Yes' : 'No');
    console.log('💾 User role:', user?.role);
    console.log('💾 Is admin:', isAdmin());

    // Validation
    if (!name.trim()) {
      displayErrorModal('กรุณากรอกชื่อสินค้า');
      return;
    }
    if (!price.trim() || isNaN(Number(price))) {
      displayErrorModal('กรุณากรอกราคาที่ถูกต้อง');
      return;
    }
    if (productSizes.length === 0) {
      displayErrorModal('กรุณาเพิ่มไซต์และสต็อกอย่างน้อย 1 ไซต์');
      return;
    }

    // Reset hasSelectedImage flag after save
    setHasSelectedImage(false);

    try {
      setSaving(true);
      
      // คำนวณ total_stock และ available_sizes
      const totalStock = productSizes.reduce((sum, ps) => sum + ps.stock_quantity, 0);
      const availableSizes = productSizes.map(ps => ps.size_name).join(',');
      
      // เตรียมข้อมูลไซต์สำหรับส่งไปยัง API
      const sizeDetails = productSizes.map(ps => {
        const size = sizes.find(s => s.name === ps.size_name);
        return {
          size_id: size?.id,
          stock_quantity: ps.stock_quantity
        };
      }).filter(sd => sd.size_id); // กรองเฉพาะที่มี size_id
      
      const productData = {
        name: name.trim(),
        description: description.trim(),
        price: parseFloat(price),
        category: category.trim(),
        brand: brand.trim(),
        productCode: productCode.trim(),
        location: location.trim(),
        image: product?.image || null,
        status: 'Active',
        total_stock: totalStock,
        available_sizes: availableSizes,
        sizeDetails: sizeDetails
      };

      console.log('💾 Form data being saved:');
      console.log('💾 Name:', name, '→', name.trim());
      console.log('💾 Price:', price, '→', parseFloat(price));
      console.log('💾 Image:', product?.image);
      console.log('💾 Product sizes:', productSizes);
      console.log('💾 Total stock:', totalStock);
      console.log('💾 Available sizes:', availableSizes);
      console.log('💾 Size details:', sizeDetails);

      console.log('💾 Product data to save:', productData);
      console.log('💾 API URL:', `${API_BASE_URL}/api/products/${productId}`);

      const response = await fetch(`${API_BASE_URL}/api/products/${productId}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(productData),
      });

      console.log('💾 Response status:', response.status);
      const responseData = await response.json();
      console.log('💾 Response data:', responseData);

      if (response.ok) {
        console.log('💾 Product updated successfully!');
        console.log('💾 Response data:', responseData);
        
        showToast('บันทึกข้อมูลเรียบร้อยแล้ว', 'success');
        
        // Navigate back to ProductDetailScreen after successful save
        setTimeout(() => {
          router.push({ pathname: '/admin/ProductDetailScreen', params: { productId: productId as string } });
        }, 1500);
      } else {
        throw new Error(responseData.error || 'ไม่สามารถบันทึกข้อมูลได้');
      }
    } catch (error: any) {
      console.error('💾 Error updating product:', error);
      showToast(`เกิดข้อผิดพลาดในการบันทึกข้อมูล: ${error.message || 'Unknown error'}`, 'error');
    } finally {
      setSaving(false);
    }
  };

  // ใช้ useFocusEffect เพื่อตรวจสอบรูปภาพที่เลือกจาก AsyncStorage
  useFocusEffect(
    useCallback(() => {
      const checkForSelectedImage = async () => {
        try {
          const imageDataString = await AsyncStorage.getItem('selectedImageData');
          if (imageDataString) {
            const imageData = JSON.parse(imageDataString);
            console.log('📸 Found image data in AsyncStorage:', imageData);
            
            // ตรวจสอบว่าเป็นข้อมูลสำหรับหน้าปัจจุบันหรือไม่
            if (imageData.source === 'edit' && imageData.productId === productId) {
              console.log('📸 Applying selected image to current product');
              console.log('📸 New image URL:', imageData.selectedImage);
              console.log('📸 Current form data BEFORE image change:', { name, price });
              
              // อัปเดตเฉพาะรูปภาพ ไม่แตะข้อมูลฟอร์ม
              setProduct(prev => {
                const updatedProduct = prev ? { ...prev, image: imageData.selectedImage } : null;
                console.log('📸 Updated product with new image:', updatedProduct?.image);
                return updatedProduct;
              });
              setSelectedImage(null);
              setHasSelectedImage(true);
              
              // ลบข้อมูลจาก AsyncStorage หลังจากใช้งานแล้ว
              await AsyncStorage.removeItem('selectedImageData');
              console.log('📸 Image data cleared from AsyncStorage');
              
              // ตรวจสอบข้อมูลฟอร์มหลังการเปลี่ยนแปลง
              setTimeout(() => {
                console.log('📸 Current form data AFTER image change:', { name, price });
                console.log('📸 Form data should be preserved!');
              }, 100);
            }
          }
        } catch (error) {
          console.error('Error reading image data from AsyncStorage:', error);
        }
      };
      
      // ตรวจสอบเฉพาะเมื่อไม่ใช่ initial load
      if (!isInitialLoad) {
        checkForSelectedImage();
      }
    }, [productId, isInitialLoad, hasSelectedImage])
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>กำลังโหลดข้อมูล...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.push({ pathname: '/admin/ProductDetailScreen', params: { productId: productId as string } })}>
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Edit Product</Text>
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
            value={name}
            onChangeText={setName}
          />
        </View>

        {/* Price */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Price</Text>
          <TextInput
            style={styles.input}
            placeholder="0.00"
            placeholderTextColor="#999"
            keyboardType="numeric"
            value={price}
            onChangeText={setPrice}
          />
        </View>

        {/* Category */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Category</Text>
          <TextInput
            style={styles.input}
            placeholder="Category"
            placeholderTextColor="#999"
            value={category}
            onChangeText={setCategory}
          />
        </View>

        {/* Location */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Location</Text>
          <TextInput
            style={styles.input}
            placeholder="Location"
            placeholderTextColor="#999"
            value={location}
            onChangeText={setLocation}
          />
        </View>

        {/* Brand */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Brand</Text>
          <TextInput
            style={styles.input}
            placeholder="Brand"
            placeholderTextColor="#999"
            value={brand}
            onChangeText={setBrand}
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
          
          {/* แสดงรูปภาพ - แสดงแค่อันที่อัปเดตล่าสุด */}
          {(selectedImage || (product?.image && product.image && product.image.trim() !== '' && product.image !== 'null')) && (
            <View style={styles.currentImageContainer}>
              <Image 
                source={{ uri: selectedImage || product?.image }} 
                style={styles.currentImage} 
              />
              <Text style={styles.currentImageText}>
                {selectedImage ? 'รูปภาพที่อัปโหลดใหม่' : 'รูปภาพปัจจุบัน'}
              </Text>
            </View>
          )}
          
          {/* ปุ่มเลือกรูปภาพ */}
          <TouchableOpacity style={styles.imageButton} onPress={() => router.push(`/admin/SelectImageScreen?source=edit&productId=${productId}`)}>
            <Text style={styles.imageButtonText}>📸 เลือกรูปภาพที่มีอยู่</Text>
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
               <Text style={styles.imageButtonText}>📱 เลือกรูปภาพจากเครื่อง</Text>
              )}
            </TouchableOpacity>
        </View>

        {/* Save Button */}
        <TouchableOpacity 
          style={[styles.saveButton, saving && styles.saveButtonDisabled]} 
          onPress={handleSave}
          disabled={saving}
        >
          <Text style={styles.saveButtonText}>
            {saving ? 'กำลังบันทึก...' : 'บันทึกการแก้ไข'}
          </Text>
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

      {/* Error Modal */}
      <Modal
        visible={showErrorModal}
        transparent={true}
        animationType="fade"
         onRequestClose={() => setShowErrorModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>ข้อผิดพลาด</Text>
              <TouchableOpacity 
                style={styles.closeButton}
                 onPress={() => setShowErrorModal(false)}
              >
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>
            <View style={styles.modalContent}>
              <Text style={styles.modalMessage}>{errorMessage}</Text>
            </View>
            <View style={styles.modalActions}>
              <TouchableOpacity 
                style={styles.confirmButton}
                 onPress={() => setShowErrorModal(false)}
              >
                <Text style={styles.confirmButtonText}>ตกลง</Text>
              </TouchableOpacity>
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
    backgroundColor: '#f8f9fa',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#666',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backIcon: {
    fontSize: 24,
    color: '#333',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  placeholder: {
    width: 40,
  },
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
  textArea: {
    height: 100,
    textAlignVertical: 'top',
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  switchLabel: {
    fontSize: 14,
    color: '#666',
    marginTop: 5,
  },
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
  // Image Styles
  currentImageContainer: {
    marginBottom: 15,
    alignItems: 'center',
  },
  currentImage: {
    width: 120,
    height: 120,
    borderRadius: 8,
    marginBottom: 5,
  },
  currentImageText: {
    fontSize: 12,
    color: '#666',
  },
  selectedImageContainer: {
    marginBottom: 15,
    alignItems: 'center',
  },
  selectedImage: {
    width: 120,
    height: 120,
    borderRadius: 8,
    marginBottom: 5,
    borderWidth: 2,
    borderColor: '#8B5CF6',
  },
  selectedImageText: {
    fontSize: 12,
    color: '#8B5CF6',
    fontWeight: '600',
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
  modalMessage: {
    fontSize: 16,
    color: '#333',
    textAlign: 'center',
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

export default EditProductScreen;
