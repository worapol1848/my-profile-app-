import React, { useState, useEffect, useCallback } from 'react';
import {
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  ScrollView,
  Image,
  Alert,
  ActivityIndicator,
  Animated,
  Dimensions,
} from 'react-native';
import { useRouter, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

// API Configuration
import { API_CONFIG } from '../../constants/api';
const API_BASE_URL = API_CONFIG.API_URL;

interface Product {
  id: string | number;
  name: string;
  stock: number;
  total_stock?: number;
  category: string;
  location: string;
  image: string;
  status: string;
  barand: string;
  sizes: string;
  productCode: string;
  orderName: string;
  storeAvailability: string;
  lastUpdate: string;
  available_sizes?: string;
}

const ProductsScreen = () => {
  const router = useRouter();
  const { user, token, logout, isAdmin } = useAuth();
  const searchParams = useLocalSearchParams();
  
  // Toast notification state
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastType, setToastType] = useState<'success' | 'error'>('success');
  const toastAnimation = useState(new Animated.Value(-100))[0];
  
  // Redirect User to UserProductsScreen
  useEffect(() => {
    if (user && !isAdmin()) {
      console.log('🔄 User detected, redirecting to UserProductsScreen...');
      router.replace('/user/UserProductsScreen');
    }
  }, [user, isAdmin]);
  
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
  
  // Check for toast parameters (เฉพาะเมื่อมาจากการกระทำที่ถูกต้อง)
  useEffect(() => {
    if (searchParams.toast && searchParams.type && searchParams.from) {
      // ตรวจสอบว่าเป็น navigation จาก CreateProductScreen หรือ ProductDetailScreen (ลบสินค้า)
      const isFromCreate = searchParams.from === 'create';
      const isFromDelete = searchParams.from === 'delete';
      const shouldRefresh = searchParams.refresh === 'true';
      
      if (isFromCreate || isFromDelete) {
        showToast(searchParams.toast as string, searchParams.type as 'success' | 'error');
        
        // ถ้ามี refresh parameter ให้ refresh ทันที
        if (shouldRefresh) {
          console.log('🔄 Forcing refresh after navigation...');
          // Clear search query ก่อน
          setSearchQuery('');
          // Refresh ทันที
          setTimeout(() => {
            fetchProducts('');
            fetchLowStockProducts();
          }, 300);
        }
        
        // ลบ parameters ทันทีหลังจากแสดง toast
        setTimeout(() => {
          router.replace('/admin/ProductsScreen');
        }, 100);
      }
    }
  }, [searchParams]);
  
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [addingToCart, setAddingToCart] = useState<string | number | null>(null);
  const [deletingId, setDeletingId] = useState<string | number | null>(null);
  const [purchaseNotifications, setPurchaseNotifications] = useState<any[]>([]);
  const [lowStockCount, setLowStockCount] = useState(0);

  // Check if user is logged in
  useEffect(() => {
    if (!user || !token) {
      Alert.alert('กรุณาเข้าสู่ระบบ', 'คุณต้องเข้าสู่ระบบก่อนใช้งาน', [
        {
          text: 'OK',
          onPress: () => router.replace('/LoginScreen'),
        },
      ]);
    } else {
      fetchProducts();
      fetchRecentPurchases();
      fetchLowStockProducts(); // เพิ่มการเรียก fetchLowStockProducts เมื่อ component mount
    }
  }, [user, token]);

  // ดึงข้อมูลการซื้อล่าสุด
  const fetchRecentPurchases = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/admin/recent-purchases`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });
      
      if (response.ok) {
        const data = await response.json();
        setPurchaseNotifications(data.purchases || []);
      }
    } catch (error) {
      console.error('Error fetching recent purchases:', error);
    }
  };

  // ดึงข้อมูลสินค้าที่เหลือน้อย (น้อยกว่า 5 ชิ้น) - เรียก API endpoint ที่ถูกต้อง
  const fetchLowStockProducts = async () => {
    try {
      console.log('📦 Fetching low stock count from API...');
      const response = await fetch(`${API_BASE_URL}/admin/low-stock-count`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });
      
      console.log('📦 Low stock count response status:', response.status);
      
      if (response.ok) {
        const data = await response.json();
        console.log('📦 Low stock count data:', data);
        
        if (data.success) {
          setLowStockCount(data.count || 0);
          console.log('🔄 [Admin] Low stock count:', data.count);
        } else {
          console.error('📦 Low stock count API returned success: false');
          setLowStockCount(0);
        }
      } else {
        console.error('📦 Low stock count response not ok:', response.status);
        setLowStockCount(0);
      }
    } catch (error) {
      console.error('Error fetching low stock count:', error);
      setLowStockCount(0);
    }
  };

  // Navigate to Create Product Screen
  const handleAddProduct = () => {
    router.push('/admin/CreateProductScreen');
  };


  // Logout function
  const handleLogout = () => {
    console.log('🚪 Logout button pressed in ProductsScreen');
    Alert.alert('ออกจากระบบ', 'คุณต้องการออกจากระบบหรือไม่?', [
      { text: 'ยกเลิก', style: 'cancel' },
      {
        text: 'ออกจากระบบ',
        style: 'destructive',
        onPress: async () => {
          try {
            console.log('🚪 Logging out...');
            await logout();
            console.log('🚪 Logout successful, navigating to login...');
            
            // Clear navigation stack and go to login
            router.dismissAll();
            router.replace('/LoginScreen');
            
            // Force navigation after a short delay
            setTimeout(() => {
              router.push('/LoginScreen');
            }, 200);
          } catch (error) {
            console.error('🚪 Logout error:', error);
            Alert.alert('ข้อผิดพลาด', 'ไม่สามารถออกจากระบบได้');
          }
        },
      },
    ]);
  };

  // Add to cart function (for non-admin users)
  const handleAddToCart = async (productId: string | number, productName: string, stock: number) => {
    if (stock < 1) {
      Alert.alert('สินค้าหมด', 'ขออภัย สินค้านี้หมดแล้ว');
      return;
    }

    try {
      setAddingToCart(productId);
      const response = await fetch(`${API_BASE_URL}/cart`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          product_id: productId,
          quantity: 1,
        }),
      });

      const data = await response.json();
      if (response.ok) {
        Alert.alert('✅ สำเร็จ', `เพิ่ม "${productName}" ลงตะกร้าแล้ว`, [
          { text: 'ตกลง' },
          {
            text: 'ดูตะกร้า',
            onPress: () => router.push('/user/CartScreen'),
          },
        ]);
      } else {
        throw new Error(data.error || 'Failed to add to cart');
      }
    } catch (error: any) {
      Alert.alert('ข้อผิดพลาด', error.message);
    } finally {
      setAddingToCart(null);
    }
  };

  // Delete product function (Admin only)
  const handleDeleteProduct = (productId: string | number, productName: string) => {
    if (!isAdmin()) {
      Alert.alert('ไม่มีสิทธิ์', 'เฉพาะ Admin เท่านั้นที่สามารถลบสินค้าได้');
      return;
    }

    console.log('🔵 handleDeleteProduct called with:', productId, productName);
    console.log('🔵 Product ID type:', typeof productId);
    
    Alert.alert(
      'ยืนยันการลบ',
      `คุณต้องการลบสินค้า "${productName}" หรือไม่?`,
      [
        {
          text: 'ยกเลิก',
          style: 'cancel',
          onPress: () => console.log('🔵 Delete cancelled')
        },
        {
          text: 'ลบ',
          style: 'destructive',
          onPress: async () => {
            try {
              setDeletingId(productId);
              const deleteUrl = `${API_BASE_URL}/products/${productId}`;
              console.log('🔵 Sending DELETE to:', deleteUrl);
              console.log('🔵 Using token:', token ? 'Yes' : 'No');
              
              const response = await fetch(deleteUrl, {
                method: 'DELETE',
                headers: {
                  'Authorization': `Bearer ${token}`,
                  'Content-Type': 'application/json',
                },
              });

              console.log('🔵 Response status:', response.status);
              const responseData = await response.json();
              console.log('🔵 Response data:', responseData);

              if (response.status === 401 && responseData.expired) {
                Alert.alert('Token หมดอายุ', 'กรุณาเข้าสู่ระบบใหม่', [
                  {
                    text: 'OK',
                    onPress: async () => {
                      await logout();
                      router.replace('/LoginScreen');
                    },
                  },
                ]);
                return;
              }

              if (!response.ok) {
                throw new Error(responseData.error || 'Failed to delete product');
              }

              console.log('🔵 Delete successful! Refreshing list...');
              Alert.alert('สำเร็จ', 'ลบสินค้าเรียบร้อยแล้ว');
              // Refresh products list
              setTimeout(() => {
                console.log('🔄 Refreshing products after delete...');
                fetchProducts(searchQuery);
              }, 500);
            } catch (err: any) {
              console.error('🔵 Delete error:', err);
              Alert.alert('ข้อผิดพลาด', err.message || 'ไม่สามารถลบสินค้าได้');
            } finally {
              setDeletingId(null);
            }
          }
        }
      ]
    );
  };

  // Fetch products from API with optional search query
  const fetchProducts = async (query: string = '') => {
    try {
      setLoading(true);
      setError(null);
      
      // Build URL with query parameter and includeOutOfStock=true for admin to see all products
      const url = query 
        ? `${API_BASE_URL}/products?q=${encodeURIComponent(query)}&includeOutOfStock=true&_t=${Date.now()}`
        : `${API_BASE_URL}/products?includeOutOfStock=true&_t=${Date.now()}`;
      
      console.log('🔄 [Admin] Fetching products with URL:', url);
      console.log('🔄 [Admin] Timestamp:', new Date().toLocaleTimeString());
      console.log('Using token:', token ? 'Present' : 'Missing');
      
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });
      
      console.log('🔄 [Admin] Response status:', response.status);
      
      if (!response.ok) {
        if (response.status === 401) {
          const errorData = await response.json();
          if (errorData.expired) {
            Alert.alert('Token หมดอายุ', 'กรุณาเข้าสู่ระบบใหม่', [
              {
                text: 'OK',
                onPress: async () => {
                  await logout();
                  router.replace('/LoginScreen');
                },
              },
            ]);
            return;
          }
        }
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      const data = await response.json();
      
      if (!Array.isArray(data)) {
        throw new Error('Invalid data format received');
      }
      
      console.log('🔄 [Admin] API Response:', data.length, 'products');
      console.log('🔄 [Admin] First product stock:', data[0]?.total_stock);
      
      setProducts(data);
      console.log(`🔄 [Admin] Loaded ${data.length} products`);
      
      // อัปเดตจำนวนสินค้าเหลือน้อยโดยเรียก API endpoint
      fetchLowStockProducts();
      
    } catch (err: any) {
      console.error('🔄 [Admin] Fetch products error:', err);
      setError(err.message || 'Failed to load products');
      
      Alert.alert('Error', 'Failed to load products: ' + (err.message || 'Unknown error'));
    } finally {
      setLoading(false);
    }
  };

  // Debounced search function
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      fetchProducts(searchQuery);
    }, 300); // 300ms debounce

    return () => clearTimeout(timeoutId);
  }, [searchQuery]);

  // Force refresh products when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      console.log('🔄 ProductsScreen focused, refreshing data...');
      // Force refresh without search query to get latest data
      fetchProducts('');
      // Clear search query to show all products
      setSearchQuery('');
      // อัปเดต low stock products ด้วย
      fetchLowStockProducts();
    }, [token]) // เพิ่ม token เป็น dependency เพื่อให้ refresh เมื่อ token เปลี่ยน
  );

  // Auto refresh every 30 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      console.log('🔄 Auto refreshing products...');
      fetchProducts(searchQuery);
      fetchLowStockProducts();
    }, 30000); // 30 seconds

    return () => clearInterval(interval);
  }, [searchQuery]);

  // Show loading while redirecting User
  if (user && !isAdmin()) {
    return (
      <View style={styles.container}>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#8B5CF6" />
          <Text style={styles.loadingText}>กำลังเปลี่ยนหน้า...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.userBadge}>
          <View style={styles.userInfo}>
            <Ionicons name="person-circle-outline" size={32} color="#FFB800" />
            <Text style={styles.usernameText}>{user?.username}</Text>
          </View>
          <View style={styles.adminBadge}>
            <Text style={styles.adminText}>ADMIN</Text>
          </View>
        </View>
        <View style={styles.headerActions}>
          <TouchableOpacity 
            style={styles.notificationButton}
            onPress={() => router.push('/admin/NotificationsScreen')}
          >
            <Ionicons name="notifications-outline" size={24} color="#333" />
            {lowStockCount > 0 && (
              <View style={styles.notificationBadge}>
                <Text style={styles.notificationCount}>{lowStockCount}</Text>
              </View>
            )}
          </TouchableOpacity>
          <TouchableOpacity onPress={async () => {
            try {
              await logout();
              router.replace('/LoginScreen');
            } catch (error) {
              console.error('Logout error:', error);
              Alert.alert('ข้อผิดพลาด', 'ไม่สามารถออกจากระบบได้');
            }
          }} style={styles.logoutButton}>
            <Ionicons name="log-out-outline" size={24} color="#fff" />
            <Text style={styles.logoutText}>ออกจากระบบ</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Search and Filter */}
      <View style={styles.searchContainer}>
        <View style={styles.searchBar}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="Search products..."
            placeholderTextColor="#999"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} style={styles.clearButton}>
              <Text style={styles.clearIcon}>✕</Text>
            </TouchableOpacity>
          )}
        </View>
        {isAdmin() && (
          <TouchableOpacity style={styles.addButton} onPress={handleAddProduct}>
            <Text style={styles.addButtonText}>+ Add</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity 
          style={styles.filterButton}
          onPress={() => router.push('/admin/AdminBrandCategoriesScreen')}
        >
          <Text style={styles.filterText}>Categories ▼</Text>
        </TouchableOpacity>
      </View>


      {/* Products List */}
      <ScrollView style={styles.productsList} showsVerticalScrollIndicator={false}>
        {loading && (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color="#8B5CF6" />
            <Text style={styles.loadingText}>Loading products...</Text>
          </View>
        )}

        {error && !loading && (
          <View style={styles.centerContainer}>
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity style={styles.retryButton} onPress={() => fetchProducts()}>
              <Text style={styles.retryButtonText}>Retry</Text>
            </TouchableOpacity>
          </View>
        )}

        {!loading && !error && products.length === 0 && (
          <View style={styles.centerContainer}>
            <Text style={styles.emptyIcon}>📦</Text>
            <Text style={styles.emptyText}>
              {searchQuery ? `ไม่พบสินค้า "${searchQuery}"` : 'ไม่มีสินค้า'}
            </Text>
            {searchQuery && (
              <TouchableOpacity 
                style={styles.clearSearchButton} 
                onPress={() => setSearchQuery('')}
              >
                <Text style={styles.clearSearchText}>ล้างการค้นหา</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {!loading && !error && products.length > 0 && (
          <View style={styles.productsGrid}>
            {products.map((product, index) => {
              // ใช้ URL ที่ backend ส่งมาโดยตรง
              console.log('🖼️ Product:', product.name, 'Image:', product.image);
              const imageUrl = product.image && product.image.trim() !== '' ? product.image : null;
              console.log('🖼️ Image URL:', imageUrl);
              
              return (
                <View key={product.id} style={styles.productCard}>
                  {imageUrl ? (
                    <Image
                      source={{ uri: imageUrl }}
                      style={styles.productImage}
                      resizeMode="cover"
                      onError={() => console.log('Image load error:', imageUrl)}
                    />
                  ) : (
                    <View style={[styles.productImage, styles.placeholderImage]}>
                      <Text style={styles.placeholderText}>📦</Text>
                      <Text style={styles.placeholderSubText}>No Image</Text>
                    </View>
                  )}
                  <View style={styles.productInfo}>
                    <View style={styles.productDetails}>
                      <Text style={styles.productName}>{product.name}</Text>
                      <Text style={styles.priceText}>ราคา: ฿{parseFloat(product.price || 0).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Text>
                      <Text style={styles.stockText}>Stock: {product.total_stock || product.stock || 0} items</Text>
                      <Text style={styles.categoryText}>Category: {product.category}</Text>
                      <Text style={styles.locationText}>Location: {product.location}</Text>
                    </View>
                    <View style={styles.productActions}>
                      <TouchableOpacity style={styles.statusButton}>
                        <Text style={styles.statusText}>{product.status}</Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  {/* Action buttons - View Product Details */}
                  <View style={styles.actionButtonsRow}>
                    {/* View Details Button */}
                    <TouchableOpacity 
                      style={styles.viewDetailsButton}
                      activeOpacity={0.7}
                      onPress={() => {
                        console.log('👁️ View details button pressed for product:', product.id);
                        router.push({
                          pathname: '/admin/ProductDetailScreen',
                          params: { productId: product.id }
                        });
                      }}
                    >
                      <View style={styles.viewDetailsButtonContent}>
                        <Text style={styles.viewDetailsText}>ดูสินค้า</Text>
                      </View>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
          </View>
        )}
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
        
        <TouchableOpacity style={styles.navItem} onPress={handleAddProduct}>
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
    </View>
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
  },

  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },

  notificationButton: {
    position: 'relative',
    padding: 8,
  },

  notificationBadge: {
    position: 'absolute',
    top: 2,
    right: 2,
    backgroundColor: '#FF4444',
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },

  notificationCount: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },

  headerLeft: {
    flex: 1,
  },

  headerTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#8B5CF6',
    marginBottom: 8,
  },

  userBadgeContainer: {
    marginTop: 4,
  },

  userBadge: {
    backgroundColor: '#FFF8ED',
    borderRadius: 35,
    paddingHorizontal: 12,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    alignSelf: 'flex-start',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#FFE4B5',
  },

  adminBadge: {
    backgroundColor: '#FFB800',
    borderRadius: 15,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },

  userBadgeIcon: {
    fontSize: 16,
    marginRight: 6,
  },

  userBadgeText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginRight: 8,
  },

  roleBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    backgroundColor: '#e0e0e0',
  },

  adminRoleBadge: {
    backgroundColor: '#ffa500',
  },

  userRoleBadge: {
    backgroundColor: '#8B5CF6',
  },

  roleBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: 'white',
    letterSpacing: 0.5,
  },

  logoutButton: {
    backgroundColor: '#DC3545',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 25,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },

  logoutText: {
    color: '#fff',
    fontWeight: '600',
    marginLeft: 6,
    fontSize: 14,
  },

  adminText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#fff',
    letterSpacing: 0.5,
  },

  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 8,
  },

  usernameText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginLeft: 6,
  },

  // Search Container Styles
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },

  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f8f8',
    borderRadius: 8,
    paddingHorizontal: 10,
    marginRight: 10,
  },

  searchIcon: {
    fontSize: 16,
    color: '#999',
    marginRight: 10,
  },

  searchInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 16,
    color: '#333',
  },

  clearButton: {
    padding: 5,
    justifyContent: 'center',
    alignItems: 'center',
  },

  clearIcon: {
    fontSize: 16,
    color: '#999',
    fontWeight: 'bold',
  },

  addButton: {
    backgroundColor: '#8B5CF6',
    borderRadius: 8,
    paddingHorizontal: 15,
    paddingVertical: 10,
    marginRight: 10,
  },

  addButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },

  filterButton: {
    paddingHorizontal: 10,
    paddingVertical: 10,
  },

  filterText: {
    color: '#8B5CF6',
    fontSize: 14,
    fontWeight: '500',
  },

  // Product List Styles
  productsList: {
    flex: 1,
    padding: 20,
  },

  productsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },

  productCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 15,
    marginBottom: 15,
    width: '48%', // 2 columns with small gap
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },

  productImage: {
    width: '100%',
    height: 120,
    borderRadius: 8,
    marginBottom: 10,
    backgroundColor: '#f0f0f0',
  },

  placeholderImage: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#e9ecef',
  },

  placeholderText: {
    fontSize: 48,
    marginBottom: 8,
  },

  placeholderSubText: {
    fontSize: 14,
    color: '#999',
    fontWeight: '500',
  },

  productInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },

  productDetails: {
    flex: 1,
  },

  productName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },

  priceText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#8B5CF6',
    marginBottom: 3,
  },

  stockText: {
    fontSize: 12,
    color: '#666',
    marginBottom: 1,
  },

  categoryText: {
    fontSize: 12,
    color: '#666',
    marginBottom: 1,
  },

  locationText: {
    fontSize: 12,
    color: '#666',
  },

  productActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  statusButton: {
    backgroundColor: '#8B5CF6',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 3,
    marginRight: 8,
  },

  statusText: {
    color: 'white',
    fontSize: 10,
    fontWeight: '500',
  },

  moreButton: {
    width: 30,
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },

  moreIcon: {
    fontSize: 20,
    color: '#8B5CF6',
  },

  actionButtonsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },

  editButton: {
    flex: 1,
    backgroundColor: '#8B5CF6',
    paddingVertical: 12,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },

  editButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },

  editIcon: {
    fontSize: 18,
    marginRight: 6,
  },

  editText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },


  viewDetailsButton: {
    flex: 1,
    backgroundColor: '#4CAF50',
    paddingVertical: 8,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },

  viewDetailsButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },

  viewDetailsIcon: {
    fontSize: 18,
    marginRight: 6,
  },

  viewDetailsText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },

  addToCartButton: {
    flex: 1,
    backgroundColor: '#8B5CF6',
    paddingVertical: 12,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },

  addToCartButtonDisabled: {
    backgroundColor: '#cccccc',
    opacity: 0.6,
  },

  addToCartButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },

  cartIcon: {
    fontSize: 18,
    marginRight: 6,
  },

  addToCartText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },

  // Loading and Error Styles
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 50,
  },

  loadingText: {
    fontSize: 16,
    color: '#666',
    marginTop: 10,
  },

  errorText: {
    fontSize: 16,
    color: '#ff4444',
    textAlign: 'center',
    marginBottom: 20,
  },

  emptyIcon: {
    fontSize: 64,
    marginBottom: 16,
  },

  emptyText: {
    fontSize: 16,
    color: '#999',
    textAlign: 'center',
    marginBottom: 16,
  },

  clearSearchButton: {
    backgroundColor: '#8B5CF6',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
    marginTop: 8,
  },

  clearSearchText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },

  retryButton: {
    backgroundColor: '#8B5CF6',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },

  retryButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },

  // Purchase Notifications Styles
  notificationsContainer: {
    backgroundColor: '#e8f5e8',
    margin: 15,
    padding: 15,
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#28a745',
  },
  notificationsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#28a745',
    marginBottom: 10,
  },
  notificationItem: {
    backgroundColor: 'white',
    padding: 10,
    borderRadius: 8,
    marginBottom: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#28a745',
  },
  notificationText: {
    fontSize: 14,
    color: '#333',
    fontWeight: '500',
  },
  notificationTime: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },



  // Bottom Navigation Styles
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
});

export default ProductsScreen;
