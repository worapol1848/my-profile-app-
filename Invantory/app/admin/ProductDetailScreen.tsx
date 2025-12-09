import React, { useState, useEffect } from 'react';
import {
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ScrollView,
  Image,
  Alert,
  ActivityIndicator,
  Animated,
  Dimensions,
} from 'react-native';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { Ionicons } from '@expo/vector-icons';

const API_BASE_URL = 'http://nindam.sytes.net:5001/api';

interface Product {
  id: number;
  name: string;
  brand: string;
  price: number;
  total_stock: number;
  image: string;
  category: string;
  location: string;
  status: string;
  productCode: string;
  available_sizes: string;
  sizes_detail: Array<{
    id: number;
    size_name: string;
    stock_quantity: number;
  }>;
  created_at: string;
  updated_at: string;
}

const ProductDetailScreen = () => {
  const router = useRouter();
  const { productId, success, toast, type, from } = useLocalSearchParams();
  const { user, token, isAdmin } = useAuth();
  
  // Redirect User to UserProductDetailScreen
  useEffect(() => {
    if (user && !isAdmin()) {
      console.log('🔄 User detected, redirecting to UserProductDetailScreen...');
      router.replace(`/user/UserProductDetailScreen?productId=${productId}&success=${success || ''}`);
    }
  }, [user, isAdmin, productId, success]);
  
  // Check for toast parameters (เฉพาะเมื่อมาจาก EditProductScreen)
  useEffect(() => {
    if (toast && type && from === 'edit') {
      showToast(toast as string, type as 'success' | 'error');
      
      // ลบ parameters ทันทีหลังจากแสดง toast
      router.replace(`/admin/ProductDetailScreen?productId=${productId}`);
    }
  }, [toast, type, from, productId]);
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [addingToCart, setAddingToCart] = useState(false);
  
  // Toast notification state
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastType, setToastType] = useState<'success' | 'error'>('success');
  const toastAnimation = useState(new Animated.Value(-100))[0];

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

  // Format number with comma separator
  const formatNumber = (num: number) => {
    return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  // ฟังก์ชันสำหรับจัดการวันที่อย่างปลอดภัย
  const formatDate = (dateString: string | null | undefined) => {
    if (!dateString) return 'Unknown';
    
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return 'Invalid Date';
      return date.toLocaleDateString('th-TH', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (error) {
      console.error('Date formatting error:', error);
      return 'Invalid Date';
    }
  };

  // Fetch product details
  const fetchProduct = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${API_BASE_URL}/products/${productId}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      const data = await response.json();
      console.log('📦 Product API response:', data);
      if (response.ok) {
        console.log('📦 Product data received:', data.product);
        console.log('📦 Product image from API:', data.product?.image);
        console.log('📦 Product image type:', typeof data.product?.image);
        setProduct(data.product);
      } else {
        throw new Error(data.error || 'Failed to load product');
      }
    } catch (error: any) {
      console.error('Fetch product error:', error);
      Alert.alert('ข้อผิดพลาด', error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (productId) {
      fetchProduct();
    }
  }, [productId]);

  // แสดงข้อความสำเร็จเมื่อกลับมาจากการแก้ไข
  useEffect(() => {
    if (success === 'true') {
      console.log('✅ Showing success message...');
      Alert.alert(
        '✅ สำเร็จ!', 
        'แก้ไขข้อมูลสินค้าเรียบร้อยแล้ว'
      );
    }
  }, [success]);

  // Force refresh when screen comes into focus
  useFocusEffect(
    React.useCallback(() => {
      console.log('🔄 ProductDetailScreen focused, refreshing data...');
      if (productId) {
        fetchProduct();
      }
    }, [productId])
  );

  // Auto refresh every 30 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      if (productId) {
        console.log('🔄 Auto refreshing product data...');
        fetchProduct();
      }
    }, 30000); // 30 seconds

    return () => clearInterval(interval);
  }, [productId]);


  // Add to cart
  const addToCart = async () => {
    if (!product) return;

    try {
      setAddingToCart(true);
      console.log('🛒 Adding to cart:', product.id, product.name);
      
      const response = await fetch(`${API_BASE_URL}/cart`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          product_id: product.id, // เปลี่ยนจาก product.product_id เป็น product.id
          quantity: 1,
        }),
      });

      console.log('🛒 Add to cart response status:', response.status);
      const data = await response.json();
      console.log('🛒 Add to cart response data:', data);

      if (response.ok) {
        Alert.alert('สำเร็จ', 'เพิ่มสินค้าลงตะกร้าแล้ว');
      } else {
        throw new Error(data.error || 'Failed to add to cart');
      }
    } catch (error: any) {
      console.error('🛒 Add to cart error:', error);
      Alert.alert('ข้อผิดพลาด', error.message || 'ไม่สามารถเพิ่มสินค้าลงตะกร้าได้');
    } finally {
      setAddingToCart(false);
    }
  };


  // Show loading while redirecting User
  if (user && !isAdmin()) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#8B5CF6" />
          <Text style={styles.loadingText}>กำลังเปลี่ยนหน้า...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#8B5CF6" />
          <Text style={styles.loadingText}>กำลังโหลด...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!product) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerContainer}>
          <Text style={styles.errorText}>ไม่พบสินค้า</Text>
          <TouchableOpacity style={styles.backButton} onPress={() => router.push('/admin/ProductsScreen')}>
            <Text style={styles.backButtonText}>กลับ</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.push('/admin/ProductsScreen')} style={styles.headerBackButton}>
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Product Details</Text>
        <TouchableOpacity onPress={() => router.push('/admin/AdminProfileScreen')} style={styles.profileButton}>
          <Text style={styles.profileIcon}>👤</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content}>
        {/* Product Image */}
        <View style={styles.imageContainer}>
        {(() => {
          console.log('🖼️ ProductDetailScreen - Product image check:');
          console.log('🖼️ product.image value:', product.image);
          console.log('🖼️ product.image type:', typeof product.image);
          console.log('🖼️ product.image === null:', product.image === null);
          console.log('🖼️ product.image === "null":', product.image === 'null');
          console.log('🖼️ product.image trim():', product.image ? product.image.trim() : 'null');
          
          // ตรวจสอบ URL รูปภาพ
          const hasValidImage = product.image && 
                               product.image.trim() !== '' && 
                               product.image !== 'null' &&
                               product.image !== '';
          
          // ใช้ URL รูปภาพที่เก็บในฐานข้อมูลโดยตรง
          const imageUrl = hasValidImage ? product.image : null;
          
          console.log('🖼️ Image URL constructed:', imageUrl);
          console.log('🖼️ Filename from database:', product.image);
          
          return hasValidImage && imageUrl ? (
            <View style={styles.imageContainer}>
              <Image 
                source={{ 
                  uri: imageUrl,
                  cache: 'reload'
                }} 
                style={styles.productImage}
                onError={(error) => {
                  console.log('🖼️ Image load error:', error.nativeEvent.error);
                  console.log('🖼️ Filename:', product.image);
                  console.log('🖼️ Full URL:', imageUrl);
                }}
                onLoad={() => {
                  console.log('🖼️ Image loaded successfully:', imageUrl);
                  console.log('🖼️ Filename:', product.image);
                }}
                onLoadStart={() => {
                  console.log('🖼️ Image loading started:', imageUrl);
                }}
                onLoadEnd={() => {
                  console.log('🖼️ Image loading ended:', imageUrl);
                }}
                resizeMode="contain"
              />
              <View style={styles.imageOverlay}>
                <Text style={styles.overlayText}>รูปภาพสินค้า</Text>
              </View>
            </View>
          ) : (
            <View style={styles.placeholderImage}>
              <Text style={styles.placeholderText}>🖼️</Text>
              <Text style={styles.placeholderText}>ไม่มีรูปภาพ</Text>
            </View>
          );
        })()}
        </View>

        {/* Product Basic Info */}
        <View style={styles.infoCard}>
          <Text style={styles.productName}>{product.name || 'Unnamed Product'}</Text>
          <Text style={styles.brandName}>{product.brand || 'Unnamed Brand'}</Text>
          <Text style={styles.categoryBadge}>{product.category?.toUpperCase() || 'NO CATEGORY'}</Text>
        </View>

        {/* Product Details */}
        <View style={styles.detailsCard}>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Price:</Text>
            <Text style={styles.detailValue}>฿{formatNumber(Number(product.price || 0))}</Text>
          </View>
          
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Stock:</Text>
            <Text style={[styles.detailValue, styles.stockValue]}>
              {product.total_stock || 0} items
            </Text>
          </View>
          
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Status:</Text>
            <Text style={[styles.detailValue, styles.statusValue]}>
              {product.status === 'active' ? 'Active' : 'Inactive'}
            </Text>
          </View>
          
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Product Code:</Text>
            <Text style={styles.detailValue}>{product.productCode || 'N/A'}</Text>
          </View>
          
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Available Sizes:</Text>
            <Text style={styles.detailValue}>{product.available_sizes || 'N/A'}</Text>
          </View>
          
          {/* Sizes Detail */}
          {product.sizes_detail && product.sizes_detail.length > 0 && (
            <View style={styles.sizesSection}>
              <Text style={styles.sizesTitle}>Size Details:</Text>
              {product.sizes_detail.map((sizeDetail, index) => (
                <View key={index} style={styles.sizeDetailRow}>
                  <Text style={styles.sizeDetailLabel}>Size {sizeDetail.size_name}:</Text>
                  <Text style={styles.sizeDetailValue}>{sizeDetail.stock_quantity} items</Text>
                </View>
              ))}
            </View>
          )}
          
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Location:</Text>
            <Text style={styles.detailValue}>{product.location || 'N/A'}</Text>
          </View>
        </View>




        {/* Action Buttons */}
        <View style={styles.actionButtons}>
          {/* Admin Only Buttons */}
          {user?.role === 'admin' && (
            <>
              <TouchableOpacity 
                style={styles.editButton}
                onPress={() => router.push({
                  pathname: '/admin/EditProductScreen',
                  params: { productId: product.id }
                })}
              >
                <Text style={styles.editButtonText}>Edit Product</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={styles.deleteButton}
                onPress={async () => {
                  console.log('🗑️ ===== DELETE BUTTON PRESSED =====');
                  console.log('🗑️ Product ID:', product.id);
                  console.log('🗑️ Product ID type:', typeof product.id);
                  console.log('🗑️ Product Name:', product.name);
                  console.log('🗑️ Full Product Data:', JSON.stringify(product, null, 2));
                  console.log('🗑️ Token available:', !!token);
                  console.log('🗑️ API Base URL:', API_BASE_URL);
                  
                  // ตรวจสอบข้อมูลสินค้าก่อนลบ
                  if (!product || !product.id) {
                    console.error('🗑️ ERROR: No product data or ID available!');
                    Alert.alert('❌ ข้อผิดพลาด', 'ไม่พบข้อมูลสินค้าหรือรหัสสินค้า');
                    return;
                  }
                  
                  try {
                    console.log('🗑️ Starting direct delete...');
                    console.log('🗑️ Full API URL:', `${API_BASE_URL}/products/${product.id}`);
                    
                    const response = await fetch(`${API_BASE_URL}/products/${product.id}`, {
                      method: 'DELETE',
                      headers: {
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'application/json',
                      },
                    });

                    console.log('🗑️ Delete response status:', response.status);
                    console.log('🗑️ Response headers:', Object.fromEntries(response.headers.entries()));

                    if (response.ok) {
                      const responseData = await response.json();
                      console.log('✅ DELETE SUCCESS!', responseData);
                  
                      // เด้งไปหน้าสินค้าพร้อมส่งข้อความ toast (สีแดง)
                      console.log('✅ Navigating back to ProductsScreen immediately...');
                      router.replace('/admin/ProductsScreen?toast=ลบสินค้าสำเร็จแล้ว!&type=error&from=delete');
                    } else {
                      const error = await response.json().catch(() => ({}));
                      console.log('🗑️ Delete failed with error:', error);
                      console.log('🗑️ Response status:', response.status);
                      console.log('🗑️ Response statusText:', response.statusText);
                      showToast(error.error || `ไม่สามารถลบสินค้าได้ (Status: ${response.status})`, 'error');
                    }
                  } catch (error: any) {
                    console.error('🗑️ Delete error:', error);
                    console.error('🗑️ Error message:', error.message);
                    console.error('🗑️ Error stack:', error.stack);
                    showToast(error.message || 'ไม่สามารถลบสินค้าได้', 'error');
                  }
                }}
              >
                <Text style={styles.deleteButtonText}>🗑️ ลบสินค้า</Text>
              </TouchableOpacity>
            </>
          )}

          {/* User Only Button - Add to Cart */}
          {user?.role !== 'admin' && (
            <TouchableOpacity 
              style={styles.addToCartButton}
              onPress={addToCart}
              disabled={addingToCart || product.stock <= 0}
            >
              {addingToCart ? (
                <ActivityIndicator color="white" />
              ) : (
                <Text style={styles.addToCartButtonText}>
                  {product.stock <= 0 ? 'สินค้าหมด' : '🛒 ใส่ตะกร้า'}
                </Text>
              )}
            </TouchableOpacity>
          )}
        </View>

        {/* Last Updated */}
        <View style={styles.lastUpdated}>
          <Text style={styles.lastUpdatedText}>
            Last updated: {formatDate(product.updated_at)}
          </Text>
        </View>
      </ScrollView>

      {/* Bottom Navigation - Admin Only */}
      <View style={styles.bottomNav}>
        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/admin/homeadmin')}>
          <View style={[styles.iconContainer, { backgroundColor: '#FF6B6B' }]}>
            <Ionicons name="home-outline" size={20} color="#fff" />
          </View>
          <Text style={styles.navText}>หน้าแรก</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/admin/ProductsScreen')}>
          <View style={[styles.iconContainer, { backgroundColor: '#4CAF50' }]}>
            <Ionicons name="storefront-outline" size={20} color="#fff" />
          </View>
          <Text style={styles.navText}>สินค้า</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/admin/CreateProductScreen')}>
          <View style={[styles.iconContainer, { backgroundColor: '#FF9800' }]}>
            <Ionicons name="add-circle-outline" size={20} color="#fff" />
          </View>
          <Text style={styles.navText}>เพิ่มสินค้า</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/admin/OrdersScreen')}>
          <View style={[styles.iconContainer, { backgroundColor: '#2196F3' }]}>
            <Ionicons name="receipt-outline" size={20} color="#fff" />
          </View>
          <Text style={styles.navText}>คำสั่งซื้อ</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/admin/AdminProfileScreen')}>
          <View style={[styles.iconContainer, { backgroundColor: '#9C27B0' }]}>
            <Ionicons name="person-outline" size={20} color="#fff" />
          </View>
          <Text style={styles.navText}>โปรไฟล์</Text>
        </TouchableOpacity>
      </View>
      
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
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#666',
    marginTop: 10,
  },
  errorText: {
    fontSize: 18,
    color: '#999',
    marginBottom: 20,
  },
  backButton: {
    backgroundColor: '#8B5CF6',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  backButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },
  headerBackButton: {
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
    fontWeight: '600',
    color: '#333',
  },
  profileButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileIcon: {
    fontSize: 24,
    color: '#8B5CF6',
  },
  content: {
    flex: 1,
  },
  imageContainer: {
    backgroundColor: 'white',
    padding: 15,
    alignItems: 'center',
    position: 'relative',
  },
  productImage: {
    width: 280,
    height: 280,
    borderRadius: 15,
    backgroundColor: '#f0f0f0',
    resizeMode: 'cover',
  },
  placeholderImage: {
    width: 280,
    height: 280,
    borderRadius: 15,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderText: {
    fontSize: 80,
    color: '#999',
  },
  placeholderSubText: {
    fontSize: 12,
    color: '#666',
    marginTop: 5,
    textAlign: 'center',
  },
  infoCard: {
    backgroundColor: 'white',
    margin: 15,
    padding: 20,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  productName: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
    textAlign: 'center',
  },
  brandName: {
    fontSize: 16,
    color: '#666',
    marginBottom: 12,
    textAlign: 'center',
  },
  categoryBadge: {
    fontSize: 14,
    fontWeight: '600',
    color: '#8B5CF6',
    backgroundColor: '#f3e8ff',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    alignSelf: 'center',
  },
  detailsCard: {
    backgroundColor: 'white',
    margin: 15,
    padding: 20,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  detailLabel: {
    fontSize: 16,
    color: '#666',
    flex: 1,
  },
  detailValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    textAlign: 'right',
    flex: 1,
  },
  stockValue: {
    color: '#4CAF50',
  },
  statusValue: {
    color: '#4CAF50',
  },
  addToCartButton: {
    backgroundColor: '#8B5CF6',
    margin: 20,
    paddingVertical: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
  addToCartButtonDisabled: {
    backgroundColor: '#ccc',
  },
  addToCartButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: '600',
  },
  bottomNav: {
    flexDirection: 'row',
    backgroundColor: 'white',
    paddingTop: 10,
    paddingBottom: 10,
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  iconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
  },
  navText: {
    fontSize: 10,
    color: '#333',
    textAlign: 'center',
    fontWeight: '500',
  },
  imageOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    paddingVertical: 8,
    alignItems: 'center',
  },
  overlayText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '500',
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 20,
    gap: 15,
  },
  editButton: {
    flex: 1,
    backgroundColor: '#8B5CF6',
    borderRadius: 10,
    paddingVertical: 15,
    alignItems: 'center',
  },
  editButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  deleteButton: {
    flex: 1,
    backgroundColor: '#dc3545',
    borderRadius: 10,
    paddingVertical: 15,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#dc3545',
  },
  deleteButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  lastUpdated: {
    marginTop: 20,
    alignItems: 'center',
  },
  lastUpdatedText: {
    fontSize: 12,
    color: '#666',
    fontStyle: 'italic',
  },
  activeNavItem: {
    backgroundColor: '#f8f9fa',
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
  
  // Sizes Detail Styles
  sizesSection: {
    marginTop: 15,
    padding: 15,
    backgroundColor: '#f8f9fa',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  sizesTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 10,
  },
  sizeDetailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },
  sizeDetailLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#555',
  },
  sizeDetailValue: {
    fontSize: 14,
    color: '#28a745',
    fontWeight: '600',
  },
});

export default ProductDetailScreen;
