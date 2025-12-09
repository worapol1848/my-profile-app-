import React, { useState, useEffect, useCallback } from 'react';
import {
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
  StatusBar,
} from 'react-native';
import { useRouter, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { Ionicons } from '@expo/vector-icons';

import { API_CONFIG } from '../../constants/api';
const API_BASE_URL = API_CONFIG.API_URL;

interface Product {
  id: string | number;
  name: string;
  stock: number;
  category: string;
  location: string;
  image: string;
  status: string;
  brand: string;
  sizes: string;
  productCode: string;
  orderName: string;
  storeAvailability: string;
  lastUpdate: string;
}

const AdminBrandProductsScreen = () => {
  const router = useRouter();
  const { user, token, logout, isAdmin } = useAuth();
  const { brandId, brandName } = useLocalSearchParams();
  
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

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
      
      console.log('📦 Fetching admin brand products from URL:', url);
      console.log('📦 Brand ID:', brandId);
      
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      console.log('📦 Response status:', response.status);

      if (response.ok) {
        const data = await response.json();
        console.log('📦 API Response:', data);
        console.log('📦 Products count:', data.length);
        
        // ตั้งค่าสินค้าที่ได้จาก API (backend จะกรองให้แล้ว)
        setProducts(Array.isArray(data) ? data : []);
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
  const handleViewProduct = (productId: string | number) => {
    router.push({
      pathname: '/admin/ProductDetailScreen',
      params: { productId }
    });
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

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="white" translucent={false} />
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <Ionicons name="arrow-back" size={24} color="white" />
          </TouchableOpacity>
          <View style={styles.titleContainer}>
            <Text style={styles.headerTitle}>{brandName || 'แบรนด์'}</Text>
            <Text style={styles.headerSubtitle}>สินค้าตามแบรนด์ (Admin)</Text>
          </View>
        </View>
        <View style={styles.headerRight}>
          <TouchableOpacity 
            style={styles.logoutButton} 
            onPress={async () => {
              try {
                await logout();
                router.replace('/LoginScreen');
              } catch (error) {
                console.error('Logout error:', error);
                Alert.alert('ข้อผิดพลาด', 'ไม่สามารถออกจากระบบได้');
              }
            }}
          >
            <Ionicons name="log-out-outline" size={20} color="#fff" />
            <Text style={styles.logoutButtonText}>ออกจากระบบ</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <View style={styles.searchBar}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="ค้นหาสินค้าในแบรนด์นี้..."
            value={searchQuery}
            onChangeText={handleSearch}
            placeholderTextColor="#999"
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
          <View style={styles.productsGrid}>
            {products.map((product, index) => {
              const imageUrl = product.image && product.image.trim() !== '' ? product.image : null;
              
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
                      <Text style={styles.stockText}>Stock: {product.stock} in stock</Text>
                      <Text style={styles.categoryText}>Category: {product.category}</Text>
                      <Text style={styles.locationText}>Location: {product.location}</Text>
                      <Text style={styles.brandText}>Brand: {product.brand || 'N/A'}</Text>
                    </View>
                    <View style={styles.productActions}>
                      <TouchableOpacity style={styles.statusButton}>
                        <Text style={styles.statusText}>{product.status}</Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  {/* Action buttons - View Product Details */}
                  <View style={styles.actionButtonsRow}>
                    <TouchableOpacity 
                      style={styles.viewDetailsButton}
                      activeOpacity={0.7}
                      onPress={() => handleViewProduct(product.id)}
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
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f8f8',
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
    backgroundColor: '#DC3545',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 25,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutButtonText: {
    color: '#fff',
    fontWeight: '600',
    marginLeft: 6,
    fontSize: 14,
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
    backgroundColor: '#f8f8f8',
    borderRadius: 8,
    paddingHorizontal: 10,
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
  productsList: {
    flex: 1,
    padding: 20,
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
    width: '48%',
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
    marginBottom: 1,
  },
  brandText: {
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
  actionButtonsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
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
  viewDetailsText: {
    color: '#fff',
    fontSize: 12,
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
});

export default AdminBrandProductsScreen;
