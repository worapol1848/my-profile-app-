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
  Modal,
} from 'react-native';
import { useRouter, useFocusEffect, useLocalSearchParams, Stack } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { API_CONFIG } from '../../constants/api';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface Product {
  id: string | number;
  name: string;
  price: number;
  total_stock: number;
  category: string;
  brand: string;
  image: string;
  status: string;
}

const UserBrandProductsScreen = () => {
  const router = useRouter();
  const { user, token, logout } = useAuth();
  const searchParams = useLocalSearchParams();
  const brandId = searchParams?.brandId as string;
  const brandName = searchParams?.brandName as string;

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [addingToCart, setAddingToCart] = useState<string | number | null>(null);
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [showOutOfStockModal, setShowOutOfStockModal] = useState(false);
  const [outOfStockProductName, setOutOfStockProductName] = useState('');

  // Format number with comma separator
  const formatNumber = (num: number) => {
    return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const handleSearch = (text: string) => {
    setSearchQuery(text);
    fetchProductsByBrand(text);
  };

  const fetchProductsByBrand = async (query: string = '') => {
    try {
      setLoading(true);
      
      const params = new URLSearchParams();
      if (brandId) {
        params.append('brand', brandId);
      }
      if (query.trim()) {
        params.append('q', query.trim());
      }

      const url = `${API_CONFIG.API_URL}/products?${params.toString()}`;
      console.log('Fetching products with URL:', url);

      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      console.log(`Found ${data.length} products for brand ${brandName}`);
      setProducts(data);
    } catch (error: any) {
      console.error('Error fetching products:', error);
      Alert.alert('ข้อผิดพลาด', 'ไม่สามารถโหลดข้อมูลสินค้าได้');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleAddToCart = async (productId: string | number, productName: string, stock: number) => {
    if (stock < 1) {
      setOutOfStockProductName(productName);
      setShowOutOfStockModal(true);
      return;
    }

    // ดึงข้อมูลสินค้าพร้อม sizes_detail
    try {
      setAddingToCart(productId);
      const response = await fetch(`${API_CONFIG.API_URL}/products/${productId}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });
      
      if (response.ok) {
        const data = await response.json();
        const product = data.product;
        
        // ตรวจสอบว่าต้องเลือกไซต์หรือไม่
        const hasSizes = (product.available_sizes && product.available_sizes.trim() !== '') || 
                         (product.sizes_detail && product.sizes_detail.length > 0);
        
        if (hasSizes) {
          Alert.alert('⚠️ ข้อผิดพลาด', 'กรุณาเลือกไซต์ก่อนเพิ่มลงตะกร้า\n\nกรุณาไปที่หน้าสินค้าเพื่อเลือกไซต์');
          setAddingToCart(null);
          return;
        }
      }
    } catch (error) {
      console.error('Error fetching product details:', error);
    }

    try {
      const token = await AsyncStorage.getItem('token');
      if (!token) {
        Alert.alert('ข้อผิดพลาด', 'กรุณาเข้าสู่ระบบใหม่');
        setAddingToCart(null);
        return;
      }

      const response = await fetch(`${API_CONFIG.API_URL}/cart`, {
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
        Alert.alert('สำเร็จ', `เพิ่ม "${productName}" ลงตะกร้าแล้ว`, [
          { text: 'ตกลง', style: 'default' },
          { text: 'ดูตะกร้า', onPress: () => router.push('/user/CartScreen') },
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

  const handleLogout = async () => {
    try {
      await logout();
      router.replace('/LoginScreen');
    } catch (error) {
      console.error('Logout error:', error);
      Alert.alert('ข้อผิดพลาด', 'ไม่สามารถออกจากระบบได้');
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchProductsByBrand('');
    }, [brandId])
  );


  if (loading) {
    return (
      <View style={styles.container}>
        <StatusBar style="light" hidden={true} />
        <LinearGradient
          colors={['#FAFAFA', '#E1EAEE']}
          style={styles.gradient}
          start={{ x: 0.187, y: 0.378 }}
          end={{ x: 0.9, y: 0.9 }}
        >
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <TouchableOpacity 
                style={styles.backButton}
                onPress={() => router.back()}
              >
                <Ionicons name="arrow-back" size={24} color="#2C3E50" />
              </TouchableOpacity>
              <View style={styles.titleContainer}>
                <Text style={styles.headerTitle}>{brandName}</Text>
                <Text style={styles.headerSubtitle}>สินค้าตามแบรนด์</Text>
              </View>
            </View>
            <TouchableOpacity 
              style={styles.userProfile}
              onPress={() => router.push('/user/UserProfileScreen')}
            >
              <View style={styles.userIcon}>
                <Ionicons name="person-outline" size={24} color="#708090" />
              </View>
              <Text style={styles.userText}>{user?.username || 'user'}</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#2C3E50" />
            <Text style={styles.loadingText}>กำลังโหลด...</Text>
          </View>
        </LinearGradient>
      </View>
    );
  }

  return (
    <>
      <Stack.Screen 
        options={{ 
          headerShown: false,
          title: '',
          headerStyle: { backgroundColor: 'transparent' },
          headerTintColor: 'transparent',
          headerTransparent: true,
          headerBackVisible: false,
          headerLeft: () => null,
          headerRight: () => null,
        }} 
      />
      <View style={styles.container}>
        <StatusBar style="light" hidden={true} />
        <LinearGradient
          colors={['#FAFAFA', '#E1EAEE']}
          style={styles.gradient}
          start={{ x: 0.187, y: 0.378 }}
          end={{ x: 0.9, y: 0.9 }}
        >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <TouchableOpacity 
              style={styles.backButton}
              onPress={() => router.back()}
            >
              <Ionicons name="arrow-back" size={24} color="#2C3E50" />
            </TouchableOpacity>
            <View style={styles.titleContainer}>
              <Text style={styles.headerTitle}>{brandName}</Text>
              <Text style={styles.headerSubtitle}>สินค้าตามแบรนด์</Text>
            </View>
          </View>
          <TouchableOpacity 
            style={styles.userProfile}
            onPress={() => router.push('/user/UserProfileScreen')}
          >
            <View style={styles.userIcon}>
              <Ionicons name="person-outline" size={24} color="#708090" />
            </View>
            <Text style={styles.userText}>{user?.username || 'user'}</Text>
          </TouchableOpacity>
        </View>

        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <View style={[styles.searchBar, isSearchFocused && styles.searchBarFocused]}>
            <Ionicons name="search-outline" size={20} color="#708090" style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder="ค้นหาสินค้า..."
              placeholderTextColor="#999"
              value={searchQuery}
              onChangeText={handleSearch}
              underlineColorAndroid="transparent"
              selectionColor="#B0C4DE"
              autoCorrect={false}
              autoCapitalize="none"
              editable={true}
              focusable={true}
              blurOnSubmit={true}
              returnKeyType="search"
              keyboardType="default"
              textContentType="none"
              autoComplete="off"
              importantForAutofill="no"
              onFocus={() => setIsSearchFocused(true)}
              onBlur={() => setIsSearchFocused(false)}
            />
          </View>
        </View>

        {/* Products List */}
        <ScrollView 
          style={styles.content} 
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchProductsByBrand(searchQuery);
              }}
            />
          }
        >
          {products.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyTitle}>ไม่พบสินค้า</Text>
              <Text style={styles.emptySubtitle}>
                ยังไม่มีสินค้าของแบรนด์ {brandName}
              </Text>
            </View>
          ) : (
            <View style={styles.productsContainer}>
              {products.map((product, index) => {
                const imageUrl = product.image && product.image.trim() !== '' ? product.image : null;
                
                return (
                  <TouchableOpacity 
                    key={product.id} 
                    style={styles.productCard}
                    onPress={() => router.push(`/user/UserProductDetailScreen?productId=${product.id}`)}
                  >
                    <View style={styles.productImageContainer}>
                      {imageUrl ? (
                        <Image
                          source={{ uri: imageUrl }}
                          style={styles.productImage}
                          resizeMode="contain"
                          onError={() => console.log('Image load error:', imageUrl)}
                        />
                      ) : (
                        <View style={styles.placeholderImage}>
                          <Ionicons name="image-outline" size={40} color="#ccc" />
                        </View>
                      )}
                      <View style={styles.statusBadge}>
                        <Text style={styles.statusText}>{product.status}</Text>
                      </View>
                    </View>
                    
                    <View style={styles.productInfo}>
                      <Text style={styles.productName}>{product.name}</Text>
                      <Text style={styles.productPrice}>฿{formatNumber(product.price)}</Text>
                      <Text style={styles.productStock}>
                        Stock: {product.total_stock || 0} ชิ้น
                      </Text>
                      <Text style={styles.productCategory}>
                        {product.category}
                      </Text>
                      
                      <TouchableOpacity
                        style={[
                          styles.addToCartButton,
                          (product.total_stock || 0) < 1 && styles.addToCartButtonDisabled
                        ]}
                        onPress={(e) => {
                          e.stopPropagation();
                          handleAddToCart(product.id, product.name, product.total_stock || 0);
                        }}
                        disabled={(product.total_stock || 0) < 1 || addingToCart === product.id}
                      >
                        {addingToCart === product.id ? (
                          <ActivityIndicator color="white" size="small" />
                        ) : (
                          <Text style={styles.addToCartButtonText}>
                            {(product.total_stock || 0) < 1 ? 'สินค้าหมด' : 'เพิ่มลงตะกร้า'}
                          </Text>
                        )}
                      </TouchableOpacity>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </ScrollView>
      </LinearGradient>
      
      {/* Out of Stock Modal */}
      <Modal
        visible={showOutOfStockModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowOutOfStockModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Ionicons name="alert-circle" size={48} color="#E74C3C" />
              <Text style={styles.modalTitle}>สินค้าหมด</Text>
              <Text style={styles.modalMessage}>
                ขออภัย สินค้า "{outOfStockProductName}" หมดแล้ว
              </Text>
            </View>
            <TouchableOpacity
              style={styles.modalButton}
              onPress={() => setShowOutOfStockModal(false)}
            >
              <Text style={styles.modalButtonText}>ตกลง</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#E1EAEE',
  },
  gradient: {
    flex: 1,
  },
  header: {
    paddingTop: 50,
    paddingBottom: 20,
    paddingHorizontal: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  backButton: {
    marginRight: 15,
    padding: 5,
  },
  titleContainer: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#2C3E50',
    textShadowColor: '#BDC3C7',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#2C3E50',
    opacity: 0.8,
  },
  userProfile: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 25,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  userIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F0F0F0',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  userText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2C3E50',
  },
  searchContainer: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    borderRadius: 25,
    paddingHorizontal: 20,
    paddingVertical: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
    borderWidth: 0,
    borderColor: 'transparent',
  },
  searchBarFocused: {
    borderWidth: 0,
    borderColor: 'transparent',
    shadowColor: '#B0C4DE',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
    backgroundColor: '#F8F8FF',
  },
  searchIcon: {
    marginRight: 12,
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
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#2C3E50',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 50,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2C3E50',
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#2C3E50',
    textAlign: 'center',
    opacity: 0.7,
  },
  productsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    columnGap: 10,
    rowGap: 15,
  },
  productCard: {
    backgroundColor: 'white',
    borderRadius: 20,
    padding: 15,
    width: '47%',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
  },
  productImageContainer: {
    position: 'relative',
    marginBottom: 10,
  },
  productImage: {
    width: '100%',
    height: 100,
    borderRadius: 15,
  },
  placeholderImage: {
    width: '100%',
    height: 100,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 15,
  },
  statusBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#2C3E50',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    color: 'white',
    fontSize: 10,
    fontWeight: '600',
  },
  productInfo: {
    flex: 1,
  },
  productName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2C3E50',
    marginBottom: 4,
  },
  productPrice: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#2C3E50',
    marginBottom: 4,
  },
  productStock: {
    fontSize: 12,
    color: '#2C3E50',
    marginBottom: 2,
    opacity: 0.7,
  },
  productCategory: {
    fontSize: 12,
    color: '#2C3E50',
    marginBottom: 12,
    opacity: 0.7,
  },
  addToCartButton: {
    backgroundColor: '#28a745',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 15,
    alignItems: 'center',
  },
  addToCartButtonDisabled: {
    backgroundColor: '#ccc',
  },
  addToCartButtonText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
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
    padding: 30,
    width: '80%',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  modalHeader: {
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#E74C3C',
    marginTop: 15,
    marginBottom: 10,
  },
  modalMessage: {
    fontSize: 16,
    color: '#2C3E50',
    textAlign: 'center',
    lineHeight: 24,
  },
  modalButton: {
    backgroundColor: '#E74C3C',
    paddingVertical: 12,
    paddingHorizontal: 40,
    borderRadius: 25,
    marginTop: 10,
  },
  modalButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default UserBrandProductsScreen;
