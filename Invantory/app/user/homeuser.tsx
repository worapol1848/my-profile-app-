import React, { useEffect, useState, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Alert, TextInput, FlatList, Image, SafeAreaView, Dimensions, Modal, ActivityIndicator, Platform } from 'react-native';
import { useRouter, Stack } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import * as NavigationBar from 'expo-navigation-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';

const API_BASE_URL = 'http://nindam.sytes.net:5001/api';

// Get screen dimensions for responsive design
const { width: screenWidth, height: screenHeight } = Dimensions.get('window');
const isSmallScreen = screenWidth < 375;
const isMediumScreen = screenWidth >= 375 && screenWidth < 414;
const isLargeScreen = screenWidth >= 414;

const UserDashboard = () => {
  const router = useRouter();
  const { user, logout, token: ctxToken } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [promoProducts, setPromoProducts] = useState<any[]>([]);
  const [currentPromoIndex, setCurrentPromoIndex] = useState(0);
  const promoScrollRef = useRef<ScrollView>(null);
  
  // Modal states
  const [showAddToCartModal, setShowAddToCartModal] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedQuantity, setSelectedQuantity] = useState(1);
  const [productWithSizes, setProductWithSizes] = useState<any>(null);
  const [addingToCart, setAddingToCart] = useState(false);
  const [cartCount, setCartCount] = useState(0);

  // Format number with comma separator
  const formatNumber = (num: number | string) => {
    const numberValue = typeof num === 'string' ? parseFloat(num) : num;
    if (isNaN(numberValue)) return '0.00';
    return numberValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  useEffect(() => {
    // ตรวจสอบว่าเป็น user หรือไม่
    if (user && user.role !== 'user') {
      Alert.alert('⚠️ ไม่มีสิทธิ์', 'คุณไม่มีสิทธิ์เข้าถึงหน้านี้');
      router.replace('/admin');
    }
    fetchProducts();
    
    // ซ่อน navigation bar
    NavigationBar.setVisibilityAsync('hidden');
    NavigationBar.setBackgroundColorAsync('transparent');
    NavigationBar.setBorderColorAsync('transparent');
    
    // ลองใช้วิธีอื่น
    try {
      NavigationBar.setBehaviorAsync('overlay-swipe');
      NavigationBar.setPositionAsync('absolute');
      NavigationBar.setButtonStyleAsync('light');
    } catch (e) {
      console.log('NavigationBar behavior not supported');
    }
    
    // ลองใช้วิธีอื่น
    setTimeout(() => {
      NavigationBar.setVisibilityAsync('hidden');
    }, 100);

    // Auto refresh every 30 seconds
    const interval = setInterval(() => {
      console.log('🔄 Auto refreshing products...');
      fetchProducts(searchQuery);
      fetchCartCount();
    }, 30000); // 30 seconds

    return () => clearInterval(interval);
  }, [user, searchQuery]);

  const fetchCartCount = async () => {
    try {
      const token = ctxToken || await AsyncStorage.getItem('token');
      if (!token) return;
      const res = await fetch(`${API_BASE_URL}/cart`, { headers: { 'Authorization': `Bearer ${token}` } });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        const items = data.cartItems || [];
        const count = items.reduce((sum: number, it: any) => sum + (Number(it.quantity) || 0), 0);
        setCartCount(count);
      }
    } catch {}
  };

  useEffect(() => {
    fetchCartCount();
  }, []);

  const fetchProducts = async (query: string = '') => {
    try {
      setLoading(true);
      
      const url = query.trim() 
        ? `${API_BASE_URL}/products?q=${encodeURIComponent(query)}&_t=${Date.now()}`
        : `${API_BASE_URL}/products?_t=${Date.now()}`;
      
      console.log('🔄 Fetching products with URL:', url);
      console.log('🔄 Timestamp:', new Date().toLocaleTimeString());

      const response = await fetch(url);
      const data = await response.json();
      
      console.log('🔄 API Response for query "' + query + '":', data);
      console.log('🔄 Number of products returned:', data.length);
      console.log('🔄 Products details:', data.map((p: any) => ({ 
        id: p.id, 
        name: p.name, 
        stock: p.total_stock, 
        status: p.status,
        image: p.image ? 'has image' : 'no image'
      })));
      
      if (!Array.isArray(data)) {
        console.error('🔄 Invalid data format:', typeof data);
        setProducts([]);
        setPromoProducts([]);
        return;
      }
      
      if (query.trim()) {
        // ถ้ามีคำค้นหา แสดงเฉพาะชื่อสินค้าที่ตรงกับคำค้น (ไม่ติดแบรนด์/หมวดอื่น)
        console.log('🔄 Setting search results:', data);
        const q = query.trim().toLowerCase();
        const filteredByName = (Array.isArray(data) ? data : []).filter((p: any) => (p.name || '').toLowerCase().includes(q));
        setProducts(filteredByName);
      } else {
        // แสดงสินค้าทั้งหมด เรียงลำดับใหม่ก่อนเก่า (lastUpdate DESC)
        const sortedProducts = data.sort((a: any, b: any) => {
          const dateA = new Date(a.lastUpdate || 0).getTime();
          const dateB = new Date(b.lastUpdate || 0).getTime();
          return dateB - dateA; // ใหม่ก่อนเก่า
        });
        console.log('🔄 Setting all products (newest first):', sortedProducts.length);
        console.log('🔄 First product:', sortedProducts[0]?.name, 'Stock:', sortedProducts[0]?.total_stock);
        console.log('🔄 All products before setting:', sortedProducts.map((p: any) => ({ 
          id: p.id, 
          name: p.name, 
          stock: p.total_stock 
        })));
        
        // ไม่มีการ filter อะไรเพิ่ม - แสดงสินค้าทั้งหมดที่ได้จาก API
        setProducts(sortedProducts);
        
        // ดึงสินค้าสำหรับแสดงในส่วน promo (สินค้าที่มีรูปภาพและมี stock)
        const productsForPromo = sortedProducts
          .filter((p: any) => p.image && p.image.trim() !== '' && (p.total_stock || 0) > 0)
          .slice(0, 10); // เอาแค่ 10 รายการแรก
        console.log('🔄 Promo products:', productsForPromo.length);
        setPromoProducts(productsForPromo);
      }
    } catch (error) {
      console.error('🔄 Error fetching products:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddToCart = async (product: any) => {
    if (product.total_stock < 1) {
      Alert.alert('สินค้าหมด', 'ขออภัย สินค้านี้หมดแล้ว');
      return;
    }

    try {
      // ดึงข้อมูลสินค้าพร้อม sizes_detail
      const response = await fetch(`${API_BASE_URL}/products/${product.id}?_t=${Date.now()}`, {
        headers: {
          'Authorization': `Bearer ${await AsyncStorage.getItem('token')}`,
        },
      });
      
      if (response.ok) {
        const data = await response.json();
        const productWithSizes = data.product;
        setProductWithSizes(productWithSizes);
        setSelectedProduct(productWithSizes);
      } else {
        setSelectedProduct(product);
      }
    } catch (error) {
      console.error('Error fetching product details:', error);
      setSelectedProduct(product);
    }

    setSelectedSize('');
    setSelectedQuantity(1);
    setShowAddToCartModal(true);
  };

  const confirmAddToCart = async () => {
    console.log('🛒 confirmAddToCart called');
    console.log('🛒 selectedProduct:', selectedProduct?.name);
    console.log('🛒 selectedSize:', selectedSize);
    console.log('🛒 selectedQuantity:', selectedQuantity);
    console.log('🛒 addingToCart:', addingToCart);
    
    if (!selectedProduct) {
      console.log('🛒 No selected product');
      setShowAddToCartModal(false);
      return;
    }
    
    // ตรวจสอบว่าต้องเลือกไซต์หรือไม่
    const hasSizes = selectedProduct && (
      (selectedProduct.available_sizes && typeof selectedProduct.available_sizes === 'string' && selectedProduct.available_sizes.trim() !== '') || 
      (selectedProduct.sizes_detail && Array.isArray(selectedProduct.sizes_detail) && selectedProduct.sizes_detail.length > 0)
    );
    
    if (hasSizes && !selectedSize) {
      Alert.alert('⚠️ ข้อผิดพลาด', 'กรุณาเลือกไซต์ก่อนเพิ่มลงตะกร้า');
      return;
    }
    
    if (addingToCart) {
      console.log('🛒 Already adding to cart, ignoring');
      return;
    }

    try {
      console.log('🛒 Starting add to cart process');
      setAddingToCart(true);
      
      const token = ctxToken || await AsyncStorage.getItem('token');
      if (!token) {
        console.log('🛒 No token found');
        Alert.alert('ข้อผิดพลาด', 'กรุณาเข้าสู่ระบบก่อน');
        setAddingToCart(false);
        setShowAddToCartModal(false);
        return;
      }

      console.log('🛒 Sending add-to-cart request', {
        url: `${API_BASE_URL}/cart`,
        product_id: selectedProduct.id,
        quantity: selectedQuantity,
        size: selectedSize || null
      });

      const response = await fetch(`${API_BASE_URL}/cart`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          product_id: selectedProduct.id,
          quantity: selectedQuantity,
          size: selectedSize || null,
        }),
      });

      let data: any = null;
      const raw = await response.text();
      try { data = JSON.parse(raw); } catch { data = { raw }; }
      console.log('🛒 Add-to-cart response', response.status, data);
      
      if (response.ok) {
        console.log('🛒 Successfully added to cart');
        // Reset state และปิด modal ทันที
        setShowAddToCartModal(false);
        setSelectedSize('');
        setSelectedQuantity(1);
        setSelectedProduct(null);
        setProductWithSizes(null);
        // อัปเดต badge แบบทันที (optimistic)
        setCartCount(prev => prev + selectedQuantity);
        fetchCartCount();
        // แสดง Alert หลังจากปิด modal แล้ว
        setTimeout(() => {
          Alert.alert('สำเร็จ', 'เพิ่มสินค้าลงตะกร้าเรียบร้อยแล้ว');
        }, 100);
      } else {
        const msg = data?.error || `เพิ่มลงตะกร้าไม่สำเร็จ (รหัส ${response.status})`;
        console.error('🛒 Add to cart failed:', msg);
        Alert.alert('ข้อผิดพลาด', msg);
        setShowAddToCartModal(false);
        setSelectedSize('');
        setSelectedQuantity(1);
        setSelectedProduct(null);
        setProductWithSizes(null);
      }
    } catch (error: any) {
      console.error('🛒 Add-to-cart error:', error?.message);
      Alert.alert('ข้อผิดพลาด', error?.message || 'ไม่สามารถเพิ่มสินค้าลงตะกร้าได้');
      setShowAddToCartModal(false);
      setSelectedSize('');
      setSelectedQuantity(1);
      setSelectedProduct(null);
      setProductWithSizes(null);
    }
    finally { 
      console.log('🛒 Setting addingToCart to false');
      setAddingToCart(false); 
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      router.replace('/LoginScreen');
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const handleSearch = (text: string) => {
    setSearchQuery(text);
    fetchProducts(text);
  };

  const categories = [
    { name: 'Nike', screen: '/user/UserBrandProductsScreen?brandId=Nike' },
    { name: 'Adidas', screen: '/user/UserBrandProductsScreen?brandId=Adidas' },
    { name: 'Puma', screen: '/user/UserBrandProductsScreen?brandId=Puma' },
    { name: 'New Balance', screen: '/user/UserBrandProductsScreen?brandId=New Balance' },
    { name: 'Asics', screen: '/user/UserBrandProductsScreen?brandId=Asics' },
    { name: 'Crocs', screen: '/user/UserBrandProductsScreen?brandId=Crocs' },
  ];

  const bottomMenuItems = [
    {
      title: 'หน้าแรก',
      icon: 'home-outline',
      screen: '/user/homeuser',
      color: '#5A5C6A'
    },
    {
      title: 'ตะกร้าสินค้า',
      icon: 'cart-outline',
      screen: '/user/CartScreen',
      color: '#5A5C6A'
    },
    {
      title: 'คำสั่งซื้อของฉัน',
      icon: 'receipt-outline',
      screen: '/user/OrdersScreen',
      color: '#5A5C6A'
    },
    {
      title: 'โปรไฟล์',
      icon: 'person-outline',
      screen: '/user/UserProfileScreen',
      color: '#5A5C6A'
    }
  ];

  const renderProduct = ({ item }) => {
    console.log('🔄 Rendering product:', item.id, item.name, 'Stock:', item.total_stock);
    return (
      <TouchableOpacity 
        style={styles.productCard}
        onPress={() => router.push(`/user/UserProductDetailScreen?productId=${item.id}`)}
      >
        <View style={styles.productImageContainer}>
          <Image 
            source={{ uri: item.image }} 
            style={styles.productImage}
            resizeMode="contain"
          />
          <View style={styles.statusBadge}>
            <Text style={styles.statusText}>Active</Text>
          </View>
        </View>
        <Text style={styles.productName}>{item.name}</Text>
        <Text style={styles.productPrice}>฿{formatNumber(item.price)}</Text>
        <Text style={styles.productStock}>Stock: {item.total_stock || 0} ชิ้น</Text>
        <Text style={styles.productCategory}>{item.category}</Text>
        <TouchableOpacity
          style={styles.addToCartButton}
          onPress={(e) => {
            e.stopPropagation();
            handleAddToCart(item);
          }}
        >
          <Text style={styles.addToCartButtonText}>เพิ่มลงตะกร้า</Text>
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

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
        <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
          {/* Header */}
      <View style={styles.header}>
            <View style={styles.headerTop}>
              <Text style={styles.brandName}>VELIN</Text>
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
              <Ionicons name="search-outline" size={20} color="#708090" style={styles.searchIcon} />
              <TextInput
                style={[
                  styles.searchInput,
                  Platform.OS === 'web' ? ({ outlineStyle: 'none', outlineWidth: 0, outlineColor: 'transparent' } as any) : null,
                ]}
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
              />
            </View>
          </View>

          {/* Promo Banner Section - Only show when not searching */}
          {!searchQuery.trim() && promoProducts.length > 0 && (
            <View style={styles.promoSection}>
              <View style={styles.promoHeader}>
                <Text style={styles.promoTitle}>สินค้า</Text>
                <View style={styles.promoIndicators}>
                  {promoProducts.map((_, index) => (
                    <View
                      key={index}
                      style={[
                        styles.promoIndicator,
                        index === currentPromoIndex && styles.promoIndicatorActive
                      ]}
                    />
                  ))}
                </View>
              </View>
              <ScrollView
                ref={promoScrollRef}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                onMomentumScrollEnd={(event) => {
                  const index = Math.round(event.nativeEvent.contentOffset.x / screenWidth);
                  setCurrentPromoIndex(index);
                }}
                style={styles.promoScrollView}
              >
                {promoProducts.map((product, index) => (
                  <TouchableOpacity
                    key={product.id}
                    style={styles.promoCard}
                    onPress={() => router.push(`/user/UserProductDetailScreen?productId=${product.id}`)}
                  >
                    <Image
                      source={{ uri: product.image }}
                      style={styles.promoImage}
                      resizeMode="cover"
                    />
                    <View style={styles.promoOverlay}>
                      <View style={styles.promoInfo}>
                        <Text style={styles.promoProductName} numberOfLines={1}>{product.name}</Text>
                        <Text style={styles.promoProductPrice}>฿{formatNumber(product.price)}</Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              {promoProducts.length > 1 && (
                <View style={styles.promoNavigation}>
                  <TouchableOpacity
                    style={styles.promoNavButton}
                    onPress={() => {
                      const newIndex = currentPromoIndex > 0 ? currentPromoIndex - 1 : promoProducts.length - 1;
                      setCurrentPromoIndex(newIndex);
                      promoScrollRef.current?.scrollTo({ x: newIndex * screenWidth, animated: true });
                    }}
                  >
                    <Ionicons name="chevron-back" size={24} color="#2C3E50" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.promoNavButton}
                    onPress={() => {
                      const newIndex = currentPromoIndex < promoProducts.length - 1 ? currentPromoIndex + 1 : 0;
                      setCurrentPromoIndex(newIndex);
                      promoScrollRef.current?.scrollTo({ x: newIndex * screenWidth, animated: true });
                    }}
                  >
                    <Ionicons name="chevron-forward" size={24} color="#2C3E50" />
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}

          {/* Categories Section - Only show when not searching */}
          {!searchQuery.trim() && (
            <View style={styles.categoriesSection}>
              <Text style={styles.sectionTitle}>หมวดหมู่</Text>
              <View style={styles.categoriesGrid}>
                {categories.map((category, index) => (
                  <TouchableOpacity
                    key={index}
                    style={styles.categoryButton}
                    onPress={() => router.push(category.screen as any)}
                  >
                    <Text style={styles.categoryText}>{category.name}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {/* Products Section */}
          <View style={styles.productsSection}>
            <Text style={styles.sectionTitle}>
              {searchQuery.trim() ? `ผลการค้นหา: "${searchQuery}"` : 'สินค้า'}
            </Text>
            {loading ? (
              <View style={styles.loadingContainer}>
                <Text style={styles.loadingText}>กำลังโหลด...</Text>
              </View>
            ) : (
              searchQuery.trim() ? (
                <View style={styles.productsGridFull}>
                  {products.filter((p: any) => (p.name || '').toLowerCase().includes(searchQuery.trim().toLowerCase())).map((product, index) => (
                    <TouchableOpacity 
                      key={product.id}
                      style={styles.productCardFull}
                      onPress={() => router.push(`/user/UserProductDetailScreen?productId=${product.id}`)}
                    >
                      <View style={styles.productImageContainer}>
                        <Image 
                          source={{ uri: product.image }} 
                          style={styles.productImageFull}
                          resizeMode="contain"
                        />
                        <View style={styles.statusBadge}>
                          <Text style={styles.statusText}>Active</Text>
                        </View>
                      </View>
                      <Text style={styles.productName}>{product.name}</Text>
                      <Text style={styles.productPrice}>฿{formatNumber(product.price)}</Text>
                      <Text style={styles.productStock}>Stock: {product.total_stock || 0} ชิ้น</Text>
                      <Text style={styles.productCategory}>{product.category}</Text>
                      <TouchableOpacity
                        style={styles.addToCartButton}
                        onPress={(e) => {
                          e.stopPropagation();
                          handleAddToCart(product);
                        }}
                      >
                        <Text style={styles.addToCartButtonText}>เพิ่มลงตะกร้า</Text>
                      </TouchableOpacity>
                    </TouchableOpacity>
                  ))}
                  {products.length === 0 && (
                    <View style={styles.noResultsContainer}>
                      <Text style={styles.noResultsText}>ไม่พบสินค้าที่ค้นหา</Text>
                    </View>
                  )}
                </View>
              ) : (
                <FlatList
                  data={products}
                  renderItem={renderProduct}
                  keyExtractor={(item) => item.id.toString()}
                  numColumns={2}
                  columnWrapperStyle={styles.row}
                  contentContainerStyle={styles.productsGrid}
                  showsVerticalScrollIndicator={false}
                  ListEmptyComponent={() => (
                    <View style={styles.noResultsContainer}>
                      <Text style={styles.noResultsText}>ไม่มีสินค้า</Text>
                    </View>
                  )}
                />
              )
            )}
          </View>

        </ScrollView>

        {/* Add to Cart Modal */}
        <Modal
          visible={showAddToCartModal}
          transparent={true}
          animationType="slide"
          onRequestClose={() => setShowAddToCartModal(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContainer}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>เพิ่มลงตะกร้า</Text>
                <TouchableOpacity 
                  onPress={() => setShowAddToCartModal(false)}
                  style={styles.closeButton}
                >
                  <Ionicons name="close" size={24} color="#666" />
                </TouchableOpacity>
              </View>
              
              {selectedProduct && (
                <ScrollView style={styles.modalContent} showsVerticalScrollIndicator={false}>
                  {/* Product Image */}
                  <View style={styles.productImageModalContainer}>
                    <Image 
                      source={{ uri: selectedProduct.image }} 
                      style={styles.productImageModal}
                      resizeMode="contain"
                    />
                  </View>
                  
                  {/* Product Details */}
                  <View style={styles.productDetailsContainer}>
                    <Text style={styles.productNameModal}>{selectedProduct.name}</Text>
                    <Text style={styles.productPriceModal}>฿{formatNumber(selectedProduct.price)}</Text>
                    <Text style={styles.productCategoryModal}>{selectedProduct.category}</Text>
                    <Text style={styles.productStockModal}>Stock: {selectedProduct.total_stock || 0} ชิ้น</Text>
                  </View>
                  
                  {/* Size Selection */}
                  {selectedProduct && ((selectedProduct.available_sizes && typeof selectedProduct.available_sizes === 'string' && selectedProduct.available_sizes.trim() !== '') || 
                     (selectedProduct.sizes_detail && Array.isArray(selectedProduct.sizes_detail) && selectedProduct.sizes_detail.length > 0)) && (
                    <View style={styles.selectionContainer}>
                      <Text style={styles.selectionTitle}>เลือกไซต์ *</Text>
                      <View style={styles.sizeOptions}>
                        {(selectedProduct.available_sizes && typeof selectedProduct.available_sizes === 'string' 
                          ? selectedProduct.available_sizes.split(',') 
                          : selectedProduct.sizes_detail?.map((s: any) => s.size_name) || []).map((size: string) => {
                          const sizeStr = typeof size === 'string' ? size.trim() : String(size);
                          return (
                            <TouchableOpacity
                              key={sizeStr}
                              style={[
                                styles.sizeOption,
                                selectedSize === sizeStr && styles.sizeOptionSelected
                              ]}
                              onPress={() => {
                                setSelectedSize(sizeStr);
                                // รีเซ็ตจำนวนเป็น 1 เมื่อเลือกไซต์ใหม่
                                setSelectedQuantity(1);
                              }}
                            >
                              <Text style={[
                                styles.sizeOptionText,
                                selectedSize === sizeStr && styles.sizeOptionTextSelected
                              ]}>
                                {sizeStr}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                      {!selectedSize && (
                        <Text style={styles.warningText}>⚠️ กรุณาเลือกไซต์ก่อนเพิ่มลงตะกร้า</Text>
                      )}
                    </View>
                  )}
                  
                  {/* Quantity Selection */}
                  <View style={styles.selectionContainer}>
                    <Text style={styles.selectionTitle}>จำนวน</Text>
                    <View style={styles.quantityContainer}>
                      {/** หากสินค้ามีหลายไซต์ บังคับให้เลือกไซต์ก่อนถึงจะปรับจำนวนได้ */}
                      {selectedProduct && ((selectedProduct.available_sizes && typeof selectedProduct.available_sizes === 'string' && selectedProduct.available_sizes.trim() !== '') || 
                        (selectedProduct.sizes_detail && Array.isArray(selectedProduct.sizes_detail) && selectedProduct.sizes_detail.length > 0)) && !selectedSize && (
                        <Text style={styles.noSizeText}>กรุณาเลือกไซต์ก่อน</Text>
                      )}
                      <TouchableOpacity
                        style={[
                          styles.quantityButton,
                          (selectedQuantity <= 1 || (selectedProduct && ((selectedProduct.available_sizes && typeof selectedProduct.available_sizes === 'string' && selectedProduct.available_sizes.trim() !== '') || 
                            (selectedProduct.sizes_detail && Array.isArray(selectedProduct.sizes_detail) && selectedProduct.sizes_detail.length > 0)) && !selectedSize)) && styles.quantityButtonDisabled
                        ]}
                        onPress={() => setSelectedQuantity(Math.max(1, selectedQuantity - 1))}
                        disabled={selectedQuantity <= 1 || (selectedProduct && ((selectedProduct.available_sizes && typeof selectedProduct.available_sizes === 'string' && selectedProduct.available_sizes.trim() !== '') || 
                          (selectedProduct.sizes_detail && Array.isArray(selectedProduct.sizes_detail) && selectedProduct.sizes_detail.length > 0)) && !selectedSize)}
                      >
                        <Ionicons name="remove" size={20} color={(selectedQuantity <= 1 || (selectedProduct && ((selectedProduct.available_sizes && typeof selectedProduct.available_sizes === 'string' && selectedProduct.available_sizes.trim() !== '') || 
                          (selectedProduct.sizes_detail && Array.isArray(selectedProduct.sizes_detail) && selectedProduct.sizes_detail.length > 0)) && !selectedSize)) ? "#ccc" : "#2C3E50"} />
                      </TouchableOpacity>
                      <Text style={styles.quantityText}>{selectedQuantity}</Text>
                      <TouchableOpacity
                        style={[styles.quantityButton, (() => {
                          if (!selectedProduct) return true;
                          // หาสต็อกของไซต์ที่เลือก
                          let maxQuantity = selectedProduct.total_stock || 0;
                          if (selectedSize && selectedProduct.sizes_detail && Array.isArray(selectedProduct.sizes_detail)) {
                            const selectedSizeDetail = selectedProduct.sizes_detail.find((size: any) => size.size_name === selectedSize);
                            if (selectedSizeDetail) {
                              maxQuantity = selectedSizeDetail.stock_quantity;
                            }
                          }
                          const needSelect = (selectedProduct.available_sizes && typeof selectedProduct.available_sizes === 'string' && selectedProduct.available_sizes.trim() !== '') || 
                            (selectedProduct.sizes_detail && Array.isArray(selectedProduct.sizes_detail) && selectedProduct.sizes_detail.length > 0);
                          return (needSelect && !selectedSize) || selectedQuantity >= maxQuantity;
                        })() && styles.quantityButtonDisabled]}
                        onPress={() => {
                          if (!selectedProduct) return;
                          // หาสต็อกของไซต์ที่เลือก
                          let maxQuantity = selectedProduct.total_stock || 0;
                          if (selectedSize && selectedProduct.sizes_detail && Array.isArray(selectedProduct.sizes_detail)) {
                            const selectedSizeDetail = selectedProduct.sizes_detail.find((size: any) => size.size_name === selectedSize);
                            if (selectedSizeDetail) {
                              maxQuantity = selectedSizeDetail.stock_quantity;
                            }
                          }
                          const needSelect = (selectedProduct.available_sizes && typeof selectedProduct.available_sizes === 'string' && selectedProduct.available_sizes.trim() !== '') || 
                            (selectedProduct.sizes_detail && Array.isArray(selectedProduct.sizes_detail) && selectedProduct.sizes_detail.length > 0);
                          if (!needSelect || selectedSize) {
                            if (selectedQuantity < maxQuantity) {
                              setSelectedQuantity(selectedQuantity + 1);
                            }
                          }
                        }}
                        disabled={(() => {
                          if (!selectedProduct) return true;
                          // หาสต็อกของไซต์ที่เลือก
                          let maxQuantity = selectedProduct.total_stock || 0;
                          if (selectedSize && selectedProduct.sizes_detail && Array.isArray(selectedProduct.sizes_detail)) {
                            const selectedSizeDetail = selectedProduct.sizes_detail.find((size: any) => size.size_name === selectedSize);
                            if (selectedSizeDetail) {
                              maxQuantity = selectedSizeDetail.stock_quantity;
                            }
                          }
                          const needSelect = (selectedProduct.available_sizes && typeof selectedProduct.available_sizes === 'string' && selectedProduct.available_sizes.trim() !== '') || 
                            (selectedProduct.sizes_detail && Array.isArray(selectedProduct.sizes_detail) && selectedProduct.sizes_detail.length > 0);
                          return (needSelect && !selectedSize) || selectedQuantity >= maxQuantity;
                        })()}
                      >
                        <Ionicons name="add" size={20} color={(() => {
                          if (!selectedProduct) return "#ccc";
                          // หาสต็อกของไซต์ที่เลือก
                          let maxQuantity = selectedProduct.total_stock || 0;
                          if (selectedSize && selectedProduct.sizes_detail && Array.isArray(selectedProduct.sizes_detail)) {
                            const selectedSizeDetail = selectedProduct.sizes_detail.find((size: any) => size.size_name === selectedSize);
                            if (selectedSizeDetail) {
                              maxQuantity = selectedSizeDetail.stock_quantity;
                            }
                          }
                          const needSelect = (selectedProduct.available_sizes && typeof selectedProduct.available_sizes === 'string' && selectedProduct.available_sizes.trim() !== '') || 
                            (selectedProduct.sizes_detail && Array.isArray(selectedProduct.sizes_detail) && selectedProduct.sizes_detail.length > 0);
                          return (needSelect && !selectedSize) || selectedQuantity >= maxQuantity ? "#ccc" : "#2C3E50";
                        })()} />
                      </TouchableOpacity>
                    </View>
                    {/* แสดงสต็อกของไซต์ที่เลือก */}
                    {selectedSize && selectedProduct.sizes_detail && (
                      <Text style={styles.stockInfoText}>
                        ไซต์ {selectedSize} เหลือ {(() => {
                          const selectedSizeDetail = selectedProduct.sizes_detail.find((size: any) => size.size_name === selectedSize);
                          return selectedSizeDetail ? selectedSizeDetail.stock_quantity : 0;
                        })()} ชิ้น
                      </Text>
                    )}
                  </View>
                  
                  {/* Total Price */}
                  <View style={styles.totalContainer}>
                    <Text style={styles.totalLabel}>ยอดรวม:</Text>
                    <Text style={styles.totalPrice}>฿{formatNumber(selectedProduct.price * selectedQuantity)}</Text>
                  </View>
                </ScrollView>
              )}
              
              {/* Modal Actions */}
              <View style={styles.modalActions}>
                <TouchableOpacity 
                  style={styles.cancelButton}
                  onPress={() => setShowAddToCartModal(false)}
                >
                  <Text style={styles.cancelButtonText}>ยกเลิก</Text>
                </TouchableOpacity>
                
                <TouchableOpacity 
                  style={[
                    styles.confirmButton,
                    (() => {
                      if (!selectedProduct) return false;
                      const hasSizes = (selectedProduct.available_sizes && typeof selectedProduct.available_sizes === 'string' && selectedProduct.available_sizes.trim() !== '') || 
                                     (selectedProduct.sizes_detail && Array.isArray(selectedProduct.sizes_detail) && selectedProduct.sizes_detail.length > 0);
                      return hasSizes && !selectedSize;
                    })() && styles.confirmButtonDisabled
                  ]}
                  onPress={(e) => {
                    e.stopPropagation();
                    console.log('🛒 Add to cart button pressed - START');
                    console.log('🛒 selectedProduct:', selectedProduct);
                    console.log('🛒 selectedSize:', selectedSize);
                    console.log('🛒 addingToCart:', addingToCart);
                    
                    // ตรวจสอบ disabled state อีกครั้ง
                    if (addingToCart) {
                      console.log('🛒 Already adding to cart, ignoring');
                      return;
                    }
                    
                    if (!selectedProduct) {
                      console.log('🛒 No selected product');
                      return;
                    }
                    
                    const hasSizes = (selectedProduct.available_sizes && typeof selectedProduct.available_sizes === 'string' && selectedProduct.available_sizes.trim() !== '') || 
                                   (selectedProduct.sizes_detail && Array.isArray(selectedProduct.sizes_detail) && selectedProduct.sizes_detail.length > 0);
                    if (hasSizes && !selectedSize) {
                      Alert.alert('⚠️ ข้อผิดพลาด', 'กรุณาเลือกไซต์ก่อนเพิ่มลงตะกร้า');
                      return;
                    }
                    
                    console.log('🛒 Calling confirmAddToCart...');
                    confirmAddToCart();
                    console.log('🛒 confirmAddToCart called - END');
                  }}
                  disabled={(() => {
                    if (!selectedProduct) return addingToCart;
                    const hasSizes = (selectedProduct.available_sizes && typeof selectedProduct.available_sizes === 'string' && selectedProduct.available_sizes.trim() !== '') || 
                                   (selectedProduct.sizes_detail && Array.isArray(selectedProduct.sizes_detail) && selectedProduct.sizes_detail.length > 0);
                    return addingToCart || (hasSizes && !selectedSize);
                  })()}
                >
                  {addingToCart ? (
                    <ActivityIndicator color="white" />
                  ) : (
                    <Text style={styles.confirmButtonText}>
                      {(() => {
                        if (!selectedProduct) return 'เพิ่มลงตะกร้า';
                        const hasSizes = (selectedProduct.available_sizes && typeof selectedProduct.available_sizes === 'string' && selectedProduct.available_sizes.trim() !== '') || 
                                       (selectedProduct.sizes_detail && Array.isArray(selectedProduct.sizes_detail) && selectedProduct.sizes_detail.length > 0);
                        return hasSizes && !selectedSize ? 'กรุณาเลือกไซต์' : 'เพิ่มลงตะกร้า';
                      })()}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Bottom Navigation */}
        <LinearGradient
          colors={['#5A5C6A', '#202D3A']}
          style={styles.bottomNavigation}
          start={{ x: 0.1, y: 0.2 }}
          end={{ x: 0.9, y: 0.8 }}
        >
          {bottomMenuItems.map((item, index) => (
            <TouchableOpacity
              key={index}
              style={styles.bottomMenuItem}
              onPress={() => router.push(item.screen as any)}
            >
              <LinearGradient
                colors={['#FAFAFA', '#E1EAEE']}
                style={styles.bottomMenuIcon}
                start={{ x: 0.187, y: 0.378 }}
                end={{ x: 0.9, y: 0.9 }}
              >
                <Ionicons name={item.icon as any} size={20} color="#2C3E50" />
                {item.icon === 'cart-outline' && cartCount > 0 && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{cartCount > 99 ? '99+' : cartCount}</Text>
                  </View>
                )}
              </LinearGradient>
              <Text style={styles.bottomMenuText}>{item.title}</Text>
            </TouchableOpacity>
          ))}
        </LinearGradient>
        </LinearGradient>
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
  scrollView: {
    flex: 1,
    paddingBottom: 150, // เพิ่มพื้นที่สำหรับ bottom navigation
  },
  header: {
    paddingTop: 50,
    paddingBottom: 20,
    paddingHorizontal: 20,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  brandName: {
    fontSize: isSmallScreen ? 48 : isMediumScreen ? 56 : 64,
    fontWeight: '900',
    color: '#2C3E50',
    textShadowColor: '#BDC3C7',
    textShadowOffset: { width: 3, height: 3 },
    textShadowRadius: 6,
  },
  userProfile: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    paddingHorizontal: 16,
    paddingVertical: 12,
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
  searchIcon: {
    marginRight: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#333',
    borderWidth: 0,
    borderColor: 'transparent',
    backgroundColor: 'transparent',
    textDecorationLine: 'none',
  },
  categoriesSection: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#2C3E50',
    marginBottom: 15,
    textShadowColor: '#BDC3C7',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  categoriesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    columnGap: 8,
    rowGap: 12,
  },
  categoryButton: {
    backgroundColor: 'white',
    borderRadius: 15,
    paddingVertical: 12,
    paddingHorizontal: 16,
    width: '30%',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  categoryText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#2C3E50',
    textAlign: 'center',
  },
  productsSection: {
    paddingHorizontal: 15,
    marginBottom: 20,
  },
  productsGrid: {
    paddingHorizontal: 0,
    paddingBottom: 30,
  },
  row: {
    justifyContent: 'space-between',
    paddingHorizontal: 0,
    marginBottom: 15,
  },
  productsGridFull: {
    flexDirection: 'column',
  },
  productCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 12,
    width: '48%',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    marginBottom: 15,
    minHeight: 200,
    marginHorizontal: 0,
  },
  productCardFull: {
    backgroundColor: 'white',
    borderRadius: 20,
    padding: 15,
    marginBottom: 20,
    width: '90%',
    alignSelf: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
  },
  productImage: {
    width: 120,
    height: 120,
    borderRadius: 8,
    marginBottom: 8,
  },
  productImageContainer: {
    position: 'relative',
    width: 120,
    height: 120,
    marginBottom: 8,
  },
  statusBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#2C3E50',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  statusText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  productImageFull: {
    width: 180,
    height: 180,
    borderRadius: 15,
    marginBottom: 10,
  },
  productName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2C3E50',
    marginBottom: 4,
    textAlign: 'center',
    lineHeight: 18,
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
    marginBottom: 4,
    opacity: 0.7,
  },
  productCategory: {
    fontSize: 12,
    color: '#2C3E50',
    marginBottom: 8,
    opacity: 0.7,
  },
  addToCartButton: {
    backgroundColor: '#28a745',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  addToCartButtonText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
  },
  loadingContainer: {
    padding: 20,
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#666',
  },
  noResultsContainer: {
    padding: 20,
    alignItems: 'center',
  },
  noResultsText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
  },
  bottomNavigation: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    paddingVertical: 10,
    paddingHorizontal: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 12,
  },
  bottomMenuItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 5,
  },
  bottomMenuIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 6,
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#E53935',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: {
    color: 'white',
    fontSize: 10,
    fontWeight: '700',
  },
  bottomMenuText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#E1EAEE',
    textAlign: 'center',
    textShadowColor: '#202D3A',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  // Modal styles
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
    maxHeight: '80%',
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
    fontSize: 20,
    fontWeight: 'bold',
    color: '#2C3E50',
  },
  closeButton: {
    padding: 5,
  },
  modalContent: {
    maxHeight: 400,
  },
  productImageModalContainer: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  productImageModal: {
    width: 200,
    height: 200,
    borderRadius: 15,
  },
  productDetailsContainer: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  productNameModal: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2C3E50',
    marginBottom: 8,
    textAlign: 'center',
  },
  productPriceModal: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#10b981',
    marginBottom: 5,
    textAlign: 'center',
  },
  productCategoryModal: {
    fontSize: 14,
    color: '#666',
    marginBottom: 5,
    textAlign: 'center',
  },
  productStockModal: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
  selectionContainer: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  selectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2C3E50',
    marginBottom: 10,
  },
  sizeOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  sizeOption: {
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  sizeOptionSelected: {
    backgroundColor: '#28a745',
    borderColor: '#28a745',
  },
  sizeOptionText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2C3E50',
  },
  sizeOptionTextSelected: {
    color: 'white',
  },
  noSizeText: {
    fontSize: 14,
    color: '#666',
    fontStyle: 'italic',
    textAlign: 'center',
    paddingVertical: 10,
  },
  quantityContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
  },
  quantityButton: {
    backgroundColor: '#f3f4f6',
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quantityButtonDisabled: {
    backgroundColor: '#F5F5F5',
    borderColor: '#E0E0E0',
  },
  quantityText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2C3E50',
    minWidth: 30,
    textAlign: 'center',
  },
  stockInfoText: {
    fontSize: 12,
    color: '#3498DB',
    textAlign: 'center',
    marginTop: 5,
    fontStyle: 'italic',
  },
  warningText: {
    fontSize: 12,
    color: '#E74C3C',
    textAlign: 'center',
    marginTop: 10,
    fontWeight: '600',
  },
  totalContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: '#f8f9fa',
    marginHorizontal: 20,
    marginBottom: 20,
    borderRadius: 10,
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2C3E50',
  },
  totalPrice: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#10b981',
  },
  modalActions: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 15,
    gap: 10,
  },
  cancelButton: {
    flex: 1,
    backgroundColor: '#f3f4f6',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#666',
  },
  confirmButton: {
    flex: 1,
    backgroundColor: '#28a745',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  confirmButtonDisabled: {
    backgroundColor: '#ccc',
    opacity: 0.6,
  },
  confirmButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white',
  },
  // Promo Section Styles
  promoSection: {
    marginBottom: 25,
    paddingHorizontal: 20,
  },
  promoHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  promoTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#2C3E50',
    textShadowColor: '#BDC3C7',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  promoIndicators: {
    flexDirection: 'row',
    gap: 6,
  },
  promoIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#D1D5DB',
  },
  promoIndicatorActive: {
    backgroundColor: '#2C3E50',
    width: 20,
  },
  promoScrollView: {
    marginBottom: 10,
  },
  promoCard: {
    width: screenWidth - 40,
    height: 200,
    borderRadius: 20,
    overflow: 'hidden',
    marginRight: 10,
    backgroundColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
  },
  promoImage: {
    width: '100%',
    height: '100%',
  },
  promoOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    padding: 15,
  },
  promoInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  promoProductName: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: 'white',
    marginRight: 10,
  },
  promoProductPrice: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#10B981',
  },
  promoNavigation: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 15,
  },
  promoNavButton: {
    backgroundColor: 'white',
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
});

export default UserDashboard;