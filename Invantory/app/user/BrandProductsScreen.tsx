import React, { useState, useEffect, useCallback } from 'react';
import {
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ScrollView,
  TextInput,
  Image,
  Alert,
  ActivityIndicator,
  RefreshControl,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { API_CONFIG } from '../../constants/api';
const API_BASE_URL = API_CONFIG.API_URL;

interface Product {
  id: number;
  name: string;
  price: number;
  stock: number;
  image: string;
  category: string;
  location: string;
  status: string;
  brand: string;
  sizes: string;
  productCode: string;
  orderName: string;
}

const BrandProductsScreen = () => {
  const router = useRouter();
  const { user, token, logout } = useAuth();
  const { brandId, brandName } = useLocalSearchParams();
  
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Format number with comma separator
  const formatNumber = (num: number) => {
    return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  // ดึงข้อมูลสินค้าตามแบรนด์
  const fetchProductsByBrand = async (query: string = '') => {
    try {
      setLoading(true);
      
      // สร้าง URL สำหรับค้นหาสินค้าตามแบรนด์
      let url = `${API_BASE_URL}/products`;
      const params = new URLSearchParams();
      
      // เพิ่ม brand parameter เสมอถ้ามี brandId
      if (brandId) {
        params.append('brand', brandId as string);
      }
      
      if (query.trim()) {
        params.append('q', query.trim());
      }
      
      if (params.toString()) {
        url += `?${params.toString()}`;
      }
      
      console.log('📦 Fetching brand products from URL:', url);
      console.log('📦 Brand ID:', brandId);
      
      const response = await fetch(url);

      console.log('📦 Response status:', response.status);

      if (response.ok) {
        const data = await response.json();
        console.log('📦 API Response:', data);
        console.log('📦 Products count:', data.length);
        
        let list = Array.isArray(data) ? data : [];
        if (query.trim()) {
          const q = query.trim().toLowerCase();
          list = list.filter((p: any) => (p.name || '').toLowerCase().includes(q));
        }
        setProducts(list);
      } else {
        const errorText = await response.text();
        console.error('📦 Response error:', errorText);
        throw new Error('Failed to fetch products');
      }
    } catch (error) {
      console.error('📦 Fetch error:', error);
      setProducts([]);
    } finally {
      setLoading(false);
    }
  };

  // Refresh control
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchProductsByBrand(searchQuery);
    setRefreshing(false);
  }, [searchQuery, brandId]);

  // Search handler
  const handleSearch = (text: string) => {
    setSearchQuery(text);
    fetchProductsByBrand(text);
  };

  // Navigate to product detail
  const handleViewProduct = (productId: number) => {
    router.push(`/user/UserProductDetailScreen?productId=${productId}`);
  };

  // Add to cart
  const handleAddToCart = async (product: Product) => {
    console.log('🛒 handleAddToCart called for:', product.name);
    
    try {
      console.log('🛒 Adding to cart:', product.id, product.name);
      
      const authToken = token || await AsyncStorage.getItem('token');
      if (!authToken) {
        console.log('🛒 No token, please login');
        return;
      }

      console.log('🛒 Sending add-to-cart request', {
        url: `${API_BASE_URL}/cart`,
        product_id: product.id,
        quantity: 1,
        size: null
      });

      const response = await fetch(`${API_BASE_URL}/cart`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          product_id: product.id,
          quantity: 1,
          size: null,
        }),
      });

      const raw = await response.text();
      let data: any = null; try { data = JSON.parse(raw); } catch { data = { raw }; }
      
      console.log('🛒 Add-to-cart response', response.status, data);

      if (response.ok) {
        console.log('✅ Added to cart successfully');
      } else {
        const errorMsg = data?.error || `เพิ่มลงตะกร้าไม่สำเร็จ (รหัส ${response.status})`;
        console.error('🛒 Add to cart failed:', errorMsg);
      }
    } catch (error: any) {
      console.error('🛒 Add to cart error:', error);
    }
  };

  // Initial load
  useEffect(() => {
    fetchProductsByBrand();
  }, [brandId]);

  // Focus effect for refresh
  useFocusEffect(
    useCallback(() => {
      fetchProductsByBrand(searchQuery);
    }, [searchQuery, brandId])
  );

  // ตรวจสอบว่ามีรูปภาพหรือไม่
  const getImageUrl = (product: Product) => {
    console.log('🖼️ BrandProducts - Product:', product.name, 'Image:', product.image);
    if (!product.image || product.image.trim() === '') return null;
    console.log('🖼️ BrandProducts - Image URL:', product.image);
    return product.image;
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <Text style={styles.backIcon}>←</Text>
          </TouchableOpacity>
          <View style={styles.titleContainer}>
            <Text style={styles.headerTitle}>{brandName || 'แบรนด์'}</Text>
            <Text style={styles.headerSubtitle}>สินค้าตามแบรนด์</Text>
          </View>
        </View>
        <View style={styles.headerRight}>
          <TouchableOpacity 
            style={styles.logoutButton} 
            onPress={async () => {
              console.log('🚪 BrandProductsScreen: Logout button pressed');
              try {
                await logout();
                router.replace('/LoginScreen');
              } catch (error) {
                console.error('🚪 Logout error:', error);
                Alert.alert('ข้อผิดพลาด', 'ไม่สามารถออกจากระบบได้');
              }
            }}
          >
            <Text style={styles.logoutButtonText}>ออกจากระบบ</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={20} color="#708090" style={styles.searchIcon} />
          <TextInput
            style={[
              styles.searchInput,
              Platform.OS === 'web' ? ({ 
                outlineStyle: 'none', 
                outlineWidth: 0, 
                outlineColor: 'transparent',
                borderWidth: 0,
                borderColor: 'transparent',
                boxShadow: 'none',
                WebkitBoxShadow: 'none',
                MozBoxShadow: 'none',
              } as any) : null,
            ]}
            placeholder="ค้นหาสินค้า..."
            value={searchQuery}
            onChangeText={handleSearch}
            placeholderTextColor="#999"
            underlineColorAndroid="transparent"
            selectionColor="#B0C4DE"
            autoCorrect={false}
            autoCapitalize="none"
            editable={true}
            focusable={true}
            blurOnSubmit={false}
            returnKeyType="search"
            keyboardType="default"
            textContentType="none"
            autoComplete="off"
            importantForAutofill="no"
          />
        </View>
      </View>

      {/* Products List */}
      <ScrollView 
        style={styles.productsList}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#8B5CF6" />
            <Text style={styles.loadingText}>กำลังโหลดสินค้า...</Text>
          </View>
        ) : products.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>ไม่พบสินค้า</Text>
            <Text style={styles.emptySubText}>
              {searchQuery ? 'ลองค้นหาด้วยคำอื่น' : `ยังไม่มีสินค้าของแบรนด์ ${brandName}`}
            </Text>
          </View>
        ) : (
          products.map((product) => {
            const imageUrl = getImageUrl(product);
            const hasValidImage = imageUrl !== null;

            return (
              <View key={product.id} style={styles.productCard}>
                {/* Product Image */}
                <View style={styles.imageContainer}>
                  {hasValidImage ? (
                    <Image 
                      source={{ uri: imageUrl, cache: 'reload' }} 
                      style={styles.productImage}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={styles.placeholderImage}>
                      <Text style={styles.placeholderIcon}>📦</Text>
                      <Text style={styles.placeholderText}>No Image</Text>
                    </View>
                  )}
                </View>

                {/* Product Info */}
                <View style={styles.productInfo}>
                  <Text style={styles.productName}>{product.name}</Text>
                  <Text style={styles.productPrice}>฿{formatNumber(Number(product.price || 0))}</Text>
                  <Text style={styles.productStock}>
                    Stock: {product.stock} in stock
                  </Text>
                  <Text style={styles.productCategory}>
                    Category: {product.category || 'N/A'}
                  </Text>
                  <Text style={styles.productLocation}>
                    Location: {product.location || 'N/A'}
                  </Text>
                  
                  {/* Brand Badge */}
                  <View style={styles.brandContainer}>
                    <View style={styles.brandBadge}>
                      <Text style={styles.brandText}>
                        {product.brand || 'Unknown Brand'}
                      </Text>
                    </View>
                  </View>
                  
                  {/* Status Badge */}
                  <View style={styles.statusContainer}>
                    <View style={[
                      styles.statusBadge,
                      product.status === 'active' ? styles.activeBadge : styles.inactiveBadge
                    ]}>
                      <Text style={[
                        styles.statusText,
                        product.status === 'active' ? styles.activeText : styles.inactiveText
                      ]}>
                        {product.status === 'active' ? 'Active' : 'Inactive'}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Action Buttons */}
                <View style={styles.actionButtons}>
                  <TouchableOpacity 
                    style={styles.viewButton}
                    onPress={() => handleViewProduct(product.id)}
                  >
                    <Text style={styles.viewButtonText}>👁️ ดูสินค้า</Text>
                  </TouchableOpacity>
                  
                  <TouchableOpacity 
                    style={[
                      styles.addToCartButton,
                      product.stock <= 0 && styles.disabledButton
                    ]}
                    onPress={() => handleAddToCart(product)}
                    disabled={product.stock <= 0}
                  >
                    <Text style={[
                      styles.addToCartButtonText,
                      product.stock <= 0 && styles.disabledButtonText
                    ]}>
                      {product.stock <= 0 ? 'สินค้าหมด' : '🛒 ใส่ตะกร้า'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Bottom Navigation */}
      <View style={styles.bottomNav}>
        <TouchableOpacity style={styles.navItem} onPress={() => router.back()}>
          <Text style={styles.navIcon}>🏠</Text>
          <Text style={styles.navText}>หน้าแรก</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.navItem}>
          <Text style={[styles.navIcon, styles.activeNavIcon]}>📦</Text>
          <Text style={[styles.navText, styles.activeNavText]}>สินค้า</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/user/CartScreen')}>
          <Text style={styles.navIcon}>🛒</Text>
          <Text style={styles.navText}>ตะกร้า</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/user/OrdersScreen')}>
          <Text style={styles.navIcon}>📋</Text>
          <Text style={styles.navText}>คำสั่งซื้อ</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/user/UserProfileScreen')}>
          <Text style={styles.navIcon}>👤</Text>
          <Text style={styles.navText}>โปรไฟล์</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: '#8B5CF6',
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    marginRight: 15,
    padding: 5,
  },
  backIcon: {
    fontSize: 24,
    color: 'white',
    fontWeight: 'bold',
  },
  titleContainer: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: 'white',
    marginBottom: 2,
  },
  headerSubtitle: {
    fontSize: 14,
    color: 'white',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logoutButton: {
    backgroundColor: '#dc3545',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  logoutButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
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
    backgroundColor: '#f8f9fa',
    borderRadius: 10,
    paddingHorizontal: 15,
    paddingVertical: 10,
  },
  searchIcon: {
    fontSize: 16,
    marginRight: 10,
    color: '#666',
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#333',
    borderWidth: 0,
    borderColor: 'transparent',
    borderBottomColor: 'transparent',
    borderTopColor: 'transparent',
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    backgroundColor: 'transparent',
    outline: 'none',
    boxShadow: 'none',
    WebkitBoxShadow: 'none',
    MozBoxShadow: 'none',
  },
  productsList: {
    flex: 1,
    paddingHorizontal: 20,
  },
  loadingContainer: {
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
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 50,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#666',
    marginBottom: 8,
  },
  emptySubText: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
  },
  productCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    marginVertical: 8,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  imageContainer: {
    height: 200,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    overflow: 'hidden',
  },
  productImage: {
    width: '100%',
    height: '100%',
  },
  placeholderImage: {
    width: '100%',
    height: '100%',
    backgroundColor: '#f8f9fa',
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderIcon: {
    fontSize: 48,
    color: '#adb5bd',
    marginBottom: 8,
  },
  placeholderText: {
    fontSize: 14,
    color: '#adb5bd',
  },
  productInfo: {
    padding: 15,
  },
  productName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  productPrice: {
    fontSize: 16,
    fontWeight: '600',
    color: '#8B5CF6',
    marginBottom: 4,
  },
  productStock: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  productCategory: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  productLocation: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  brandContainer: {
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  brandBadge: {
    backgroundColor: '#e3f2fd',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  brandText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1976d2',
  },
  statusContainer: {
    alignItems: 'flex-end',
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  activeBadge: {
    backgroundColor: '#d4edda',
  },
  inactiveBadge: {
    backgroundColor: '#f8d7da',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  activeText: {
    color: '#155724',
  },
  inactiveText: {
    color: '#721c24',
  },
  actionButtons: {
    flexDirection: 'row',
    paddingHorizontal: 15,
    paddingBottom: 15,
    gap: 10,
  },
  viewButton: {
    flex: 1,
    backgroundColor: '#28a745',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  viewButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  addToCartButton: {
    flex: 1,
    backgroundColor: '#8B5CF6',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  disabledButton: {
    backgroundColor: '#adb5bd',
  },
  addToCartButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  disabledButtonText: {
    color: '#6c757d',
  },
  bottomNav: {
    flexDirection: 'row',
    backgroundColor: 'white',
    borderTopWidth: 1,
    borderTopColor: '#e9ecef',
    paddingVertical: 10,
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
  },
  navIcon: {
    fontSize: 24,
    marginBottom: 4,
    color: '#999',
  },
  activeNavIcon: {
    color: '#8B5CF6',
  },
  navText: {
    fontSize: 12,
    color: '#999',
  },
  activeNavText: {
    color: '#8B5CF6',
    fontWeight: '600',
  },
});

export default BrandProductsScreen;
