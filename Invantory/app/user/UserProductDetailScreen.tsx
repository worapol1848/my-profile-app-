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
  Modal,
} from 'react-native';
import { useRouter, useLocalSearchParams, useFocusEffect, Stack } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';

const API_BASE_URL = 'http://nindam.sytes.net:5001/api';

interface Product {
  id: number;
  name: string;
  brand: string;
  price: number;
  stock: number;
  image: string;
  category: string;
  location: string;
  status: string;
  productCode: string;
  sizes: string;
  orderName: string;
  created_at: string;
  updated_at: string;
}

const UserProductDetailScreen = () => {
  const router = useRouter();
  const { productId, success } = useLocalSearchParams();
  const { user, token } = useAuth();
  const [cartCount, setCartCount] = useState(0);
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [addingToCart, setAddingToCart] = useState(false);

  // Modal states
  const [showAddToCartModal, setShowAddToCartModal] = useState(false);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedQuantity, setSelectedQuantity] = useState(1);
  const [showOutOfStockModal, setShowOutOfStockModal] = useState(false);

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
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (error) {
      console.error('Date formatting error:', error);
      return 'Invalid Date';
    }
  };

  // ดึงข้อมูลสินค้า
  const fetchProduct = async () => {
    if (!productId) return;
    
    try {
      setLoading(true);
      console.log('📦 Fetching product:', productId);
      
      const response = await fetch(`${API_BASE_URL}/products/${productId}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        console.log('📦 Product data:', data);
        setProduct(data.product);
      } else {
        throw new Error('Failed to fetch product');
      }
    } catch (error) {
      console.error('📦 Fetch error:', error);
      Alert.alert('ข้อผิดพลาด', 'ไม่สามารถโหลดข้อมูลสินค้าได้');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProduct();
    fetchCartCount();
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
      console.log('🔄 UserProductDetailScreen focused, refreshing data...');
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
        fetchCartCount();
      }
    }, 30000); // 30 seconds

    return () => clearInterval(interval);
  }, [productId]);

  const fetchCartCount = async () => {
    try {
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

  // Add to cart
  const addToCart = async () => {
    if (!product) return;

    // ตรวจสอบว่าสินค้าหมดหรือไม่
    if ((product.total_stock || 0) <= 0) {
      setShowOutOfStockModal(true);
      return;
    }

    // เปิด modal แทนการเพิ่มลงตะกร้าโดยตรง
    setSelectedSize('');
    setSelectedQuantity(1);
    setShowAddToCartModal(true);
  };

  // Confirm add to cart
  const confirmAddToCart = async () => {
    console.log('🛒 confirmAddToCart called (detail)');
    console.log('🛒 product:', product?.name);
    console.log('🛒 selectedSize:', selectedSize);
    console.log('🛒 selectedQuantity:', selectedQuantity);
    console.log('🛒 addingToCart:', addingToCart);
    
    if (!product) {
      console.log('🛒 No product found');
      setShowAddToCartModal(false);
      return;
    }
    
    // ตรวจสอบว่าต้องเลือกไซต์หรือไม่
    const hasSizes = (product.available_sizes && product.available_sizes.trim() !== '') || 
                     (product.sizes_detail && product.sizes_detail.length > 0);
    
    if (hasSizes && !selectedSize) {
      Alert.alert('⚠️ ข้อผิดพลาด', 'กรุณาเลือกไซต์ก่อนเพิ่มลงตะกร้า');
      return;
    }
    
    if (addingToCart) {
      console.log('🛒 Already adding to cart, ignoring');
      return;
    }

    try {
      setAddingToCart(true);
      console.log('🛒 Adding to cart:', product.id, product.name);
      
      const authToken = token || await AsyncStorage.getItem('token');
      if (!authToken) {
        console.log('🛒 No token found');
        Alert.alert('ข้อผิดพลาด', 'กรุณาเข้าสู่ระบบก่อน');
        setAddingToCart(false);
        setShowAddToCartModal(false);
        return;
      }

      console.log('🛒 Sending add-to-cart (detail) request', {
        url: `${API_BASE_URL}/cart`,
        product_id: product.id,
        quantity: selectedQuantity,
        size: selectedSize || null
      });

      const response = await fetch(`${API_BASE_URL}/cart`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          product_id: product.id,
          quantity: selectedQuantity,
          size: selectedSize || null,
        }),
      });

      console.log('🛒 Add to cart response status:', response.status);
      let data: any = null;
      const raw = await response.text();
      try { data = JSON.parse(raw); } catch { data = { raw }; }
      console.log('🛒 Add to cart response data:', data);

      if (response.ok) {
        // แสดง Alert ก่อนปิด modal
        Alert.alert('สำเร็จ', 'เพิ่มสินค้าลงตะกร้าเรียบร้อยแล้ว', [
          {
            text: 'ตกลง',
            onPress: () => {
              setShowAddToCartModal(false);
              setSelectedSize('');
              setSelectedQuantity(1);
              // อัปเดต badge แบบทันที (optimistic)
              setCartCount(prev => prev + selectedQuantity);
              fetchCartCount();
            }
          }
        ]);
      } else {
        const msg = data?.error || `เพิ่มลงตะกร้าไม่สำเร็จ (รหัส ${response.status})`;
        console.error('🛒 Add to cart failed:', msg);
        Alert.alert('ข้อผิดพลาด', msg);
        setShowAddToCartModal(false);
      }
    } catch (error: any) {
      console.error('🛒 Add to cart error:', error?.message);
      Alert.alert('ข้อผิดพลาด', error?.message || 'ไม่สามารถเพิ่มสินค้าลงตะกร้าได้');
      setShowAddToCartModal(false);
    } finally {
      setAddingToCart(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#8B5CF6" />
          <Text style={styles.loadingText}>กำลังโหลดข้อมูลสินค้า...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!product) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerContainer}>
          <Text style={styles.errorText}>ไม่พบข้อมูลสินค้า</Text>
          <TouchableOpacity style={styles.backButton} onPress={() => router.push('/user/homeuser')}>
            <Text style={styles.backButtonText}>กลับ</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // ตรวจสอบว่ามีรูปภาพหรือไม่
  const hasValidImage = product.image && product.image.trim() !== '';
  const imageUrl = hasValidImage ? product.image : null;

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
              <TouchableOpacity 
                style={styles.backButton}
                onPress={() => router.back()}
              >
                <Ionicons name="arrow-back" size={24} color="#2C3E50" />
              </TouchableOpacity>
              <Text style={styles.headerTitle}>รายละเอียดสินค้า</Text>
              <View style={styles.headerRight} />
            </View>

        {/* Product Image */}
        <View style={styles.imageContainer}>
          {hasValidImage && imageUrl ? (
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
            </View>
          ) : (
            <View style={styles.placeholderImage}>
              <Text style={styles.placeholderText}>🖼️</Text>
              <Text style={styles.placeholderText}>ไม่มีรูปภาพ</Text>
            </View>
          )}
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
            <Text style={styles.detailLabel}>Sizes:</Text>
            <Text style={styles.detailValue}>{product.available_sizes || 'N/A'}</Text>
          </View>
          
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Location:</Text>
            <Text style={styles.detailValue}>{product.location || 'N/A'}</Text>
          </View>
          
          {/* Size Details */}
          {product.sizes_detail && product.sizes_detail.length > 0 && (
            <View style={styles.sizesSection}>
              <Text style={styles.sizesTitle}>รายละเอียดไซต์:</Text>
              {product.sizes_detail.map((sizeDetail, index) => (
                <View key={index} style={styles.sizeDetailRow}>
                  <Text style={styles.sizeDetailLabel}>ไซต์ {sizeDetail.size_name}:</Text>
                  <Text style={styles.sizeDetailValue}>{sizeDetail.stock_quantity} ชิ้น</Text>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Add to Cart Button - User Only */}
        <View style={styles.actionButtons}>
          <TouchableOpacity 
            style={styles.addToCartButton}
            onPress={addToCart}
            disabled={addingToCart || (product.total_stock || 0) <= 0}
          >
            {addingToCart ? (
              <ActivityIndicator color="white" />
            ) : (
              <Text style={styles.addToCartButtonText}>
                {(product.total_stock || 0) <= 0 ? 'สินค้าหมด' : 'ใส่ตะกร้า'}
              </Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Last Updated */}
        <View style={styles.lastUpdated}>
          <Text style={styles.lastUpdatedText}>
            Last updated: {formatDate(product.updated_at)}
          </Text>
        </View>
          </ScrollView>

          {/* Bottom Navigation - User Only */}
          <LinearGradient
            colors={['#5A5C6A', '#202D3A']}
            style={styles.bottomNav}
            start={{ x: 0.1, y: 0.2 }}
            end={{ x: 0.9, y: 0.8 }}
          >
            <TouchableOpacity style={styles.navItem} onPress={() => router.push('/user/homeuser')}>
              <LinearGradient
                colors={['#FAFAFA', '#E1EAEE']}
                style={styles.navIconContainer}
                start={{ x: 0.187, y: 0.378 }}
                end={{ x: 0.9, y: 0.9 }}
              >
                <Ionicons name="home-outline" size={20} color="#2C3E50" />
              </LinearGradient>
              <Text style={styles.navText}>หน้าแรก</Text>
            </TouchableOpacity>
            
            <TouchableOpacity style={styles.navItem} onPress={() => router.push('/user/CartScreen')}>
              <LinearGradient
                colors={['#FAFAFA', '#E1EAEE']}
                style={styles.navIconContainer}
                start={{ x: 0.187, y: 0.378 }}
                end={{ x: 0.9, y: 0.9 }}
              >
                <Ionicons name="cart-outline" size={20} color="#2C3E50" />
                {cartCount > 0 && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{cartCount > 99 ? '99+' : cartCount}</Text>
                  </View>
                )}
              </LinearGradient>
              <Text style={styles.navText}>ตะกร้าสินค้า</Text>
            </TouchableOpacity>
            
            <TouchableOpacity style={styles.navItem} onPress={() => router.push('/user/OrdersScreen')}>
              <LinearGradient
                colors={['#FAFAFA', '#E1EAEE']}
                style={styles.navIconContainer}
                start={{ x: 0.187, y: 0.378 }}
                end={{ x: 0.9, y: 0.9 }}
              >
                <Ionicons name="receipt-outline" size={20} color="#2C3E50" />
              </LinearGradient>
              <Text style={styles.navText}>คำสั่งซื้อของฉัน</Text>
            </TouchableOpacity>
            
            <TouchableOpacity style={styles.navItem} onPress={() => router.push('/user/UserProfileScreen')}>
              <LinearGradient
                colors={['#FAFAFA', '#E1EAEE']}
                style={styles.navIconContainer}
                start={{ x: 0.187, y: 0.378 }}
                end={{ x: 0.9, y: 0.9 }}
              >
                <Ionicons name="person-outline" size={20} color="#2C3E50" />
              </LinearGradient>
              <Text style={styles.navText}>โปรไฟล์</Text>
            </TouchableOpacity>
          </LinearGradient>
        </LinearGradient>
      </View>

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
            
            {product && (
              <ScrollView style={styles.modalContent} showsVerticalScrollIndicator={false}>
                {/* Product Image */}
                <View style={styles.productImageModalContainer}>
                  <Image 
                    source={{ uri: product.image }} 
                    style={styles.productImageModal}
                    resizeMode="contain"
                  />
                </View>
                
                {/* Product Details */}
                <View style={styles.productDetailsContainer}>
                  <Text style={styles.productNameModal}>{product.name}</Text>
                  <Text style={styles.productPriceModal}>฿{formatNumber(Number(product.price || 0))}</Text>
                  <Text style={styles.productCategoryModal}>{product.category}</Text>
                  <Text style={styles.productStockModal}>Stock: {product.total_stock || 0} ชิ้น</Text>
                </View>
                
                {/* Size Selection */}
                {(product.available_sizes && product.available_sizes.trim() !== '') || (product.sizes_detail && product.sizes_detail.length > 0) ? (
                  <View style={styles.selectionContainer}>
                    <Text style={styles.selectionTitle}>เลือกไซต์ *</Text>
                    <View style={styles.sizeOptions}>
                        {(product.available_sizes ? product.available_sizes.split(',') : product.sizes_detail?.map((s: any) => s.size_name) || []).map((size: string) => {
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
                ) : null}
                
                {/* Quantity Selection */}
                <View style={styles.selectionContainer}>
                  <Text style={styles.selectionTitle}>จำนวน</Text>
                  <View style={styles.quantityContainer}>
                    {product.available_sizes && product.available_sizes.trim() !== '' && !selectedSize && (
                      <Text style={styles.noSizeText}>กรุณาเลือกไซต์ก่อน</Text>
                    )}
                    <TouchableOpacity
                      style={[
                        styles.quantityButton,
                        (selectedQuantity <= 1 || (product.available_sizes && product.available_sizes.trim() !== '' && !selectedSize)) && styles.quantityButtonDisabled
                      ]}
                      onPress={() => setSelectedQuantity(Math.max(1, selectedQuantity - 1))}
                      disabled={selectedQuantity <= 1 || (product.available_sizes && product.available_sizes.trim() !== '' && !selectedSize)}
                    >
                      <Ionicons name="remove" size={20} color={(selectedQuantity <= 1 || (product.available_sizes && product.available_sizes.trim() !== '' && !selectedSize)) ? "#ccc" : "#2C3E50"} />
                    </TouchableOpacity>
                    <Text style={styles.quantityText}>{selectedQuantity}</Text>
                    <TouchableOpacity
                      style={[styles.quantityButton, (() => {
                        // หาสต็อกของไซต์ที่เลือก
                        let maxQuantity = product.total_stock || 0;
                        if (selectedSize && product.sizes_detail) {
                          const selectedSizeDetail = product.sizes_detail.find((size: any) => size.size_name === selectedSize);
                          if (selectedSizeDetail) {
                            maxQuantity = selectedSizeDetail.stock_quantity;
                          }
                        }
                        const needSelect = product.available_sizes && product.available_sizes.trim() !== '' && !selectedSize;
                        return needSelect || selectedQuantity >= maxQuantity;
                      })() && styles.quantityButtonDisabled]}
                      onPress={() => {
                        // หาสต็อกของไซต์ที่เลือก
                        let maxQuantity = product.total_stock || 0;
                        if (selectedSize && product.sizes_detail) {
                          const selectedSizeDetail = product.sizes_detail.find((size: any) => size.size_name === selectedSize);
                          if (selectedSizeDetail) {
                            maxQuantity = selectedSizeDetail.stock_quantity;
                          }
                        }
                        const needSelect = product.available_sizes && product.available_sizes.trim() !== '' && !selectedSize;
                        if (!needSelect && selectedQuantity < maxQuantity) {
                          setSelectedQuantity(selectedQuantity + 1);
                        }
                      }}
                      disabled={(() => {
                        // หาสต็อกของไซต์ที่เลือก
                        let maxQuantity = product.total_stock || 0;
                        if (selectedSize && product.sizes_detail) {
                          const selectedSizeDetail = product.sizes_detail.find((size: any) => size.size_name === selectedSize);
                          if (selectedSizeDetail) {
                            maxQuantity = selectedSizeDetail.stock_quantity;
                          }
                        }
                        const needSelect = product.available_sizes && product.available_sizes.trim() !== '' && !selectedSize;
                        return needSelect || selectedQuantity >= maxQuantity;
                      })()}
                    >
                      <Ionicons name="add" size={20} color={(() => {
                        // หาสต็อกของไซต์ที่เลือก
                        let maxQuantity = product.total_stock || 0;
                        if (selectedSize && product.sizes_detail) {
                          const selectedSizeDetail = product.sizes_detail.find((size: any) => size.size_name === selectedSize);
                          if (selectedSizeDetail) {
                            maxQuantity = selectedSizeDetail.stock_quantity;
                          }
                        }
                        const needSelect = product.available_sizes && product.available_sizes.trim() !== '' && !selectedSize;
                        return (needSelect || selectedQuantity >= maxQuantity) ? "#ccc" : "#2C3E50";
                      })()} />
                    </TouchableOpacity>
                  </View>
                  {/* แสดงสต็อกของไซต์ที่เลือก */}
                  {selectedSize && product.sizes_detail && (
                    <Text style={styles.stockInfoText}>
                      ไซต์ {selectedSize} เหลือ {(() => {
                        const selectedSizeDetail = product.sizes_detail.find((size: any) => size.size_name === selectedSize);
                        return selectedSizeDetail ? selectedSizeDetail.stock_quantity : 0;
                      })()} ชิ้น
                    </Text>
                  )}
                </View>
                
                {/* Total Price */}
                <View style={styles.totalContainer}>
                  <Text style={styles.totalLabel}>ยอดรวม:</Text>
                  <Text style={styles.totalPrice}>฿{formatNumber(Number(product.price || 0) * selectedQuantity)}</Text>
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
                    const hasSizes = (product.available_sizes && product.available_sizes.trim() !== '') || 
                                   (product.sizes_detail && product.sizes_detail.length > 0);
                    return hasSizes && !selectedSize;
                  })() && styles.confirmButtonDisabled
                ]}
                onPress={() => {
                  console.log('🛒 Add to cart button pressed (detail) - START');
                  console.log('🛒 Button style:', styles.confirmButton);
                  console.log('🛒 Button disabled:', addingToCart);
                  console.log('🛒 Calling confirmAddToCart...');
                  confirmAddToCart();
                  console.log('🛒 confirmAddToCart called (detail) - END');
                }}
                disabled={(() => {
                  const hasSizes = (product.available_sizes && product.available_sizes.trim() !== '') || 
                                 (product.sizes_detail && product.sizes_detail.length > 0);
                  return addingToCart || (hasSizes && !selectedSize);
                })()}
              >
                {addingToCart ? (
                  <ActivityIndicator color="white" />
                ) : (
                  <Text style={styles.confirmButtonText}>
                    {(() => {
                      const hasSizes = (product.available_sizes && product.available_sizes.trim() !== '') || 
                                     (product.sizes_detail && product.sizes_detail.length > 0);
                      return hasSizes && !selectedSize ? 'กรุณาเลือกไซต์' : 'เพิ่มลงตะกร้า';
                    })()}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
      
      {/* Out of Stock Modal */}
      <Modal
        visible={showOutOfStockModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowOutOfStockModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.outOfStockModalHeader}>
              <Ionicons name="alert-circle" size={48} color="#E74C3C" />
              <Text style={styles.outOfStockModalTitle}>สินค้าหมด</Text>
              <Text style={styles.outOfStockModalMessage}>
                ขออภัย สินค้า "{product?.name || ''}" หมดแล้ว
              </Text>
            </View>
            <TouchableOpacity
              style={styles.outOfStockModalButton}
              onPress={() => setShowOutOfStockModal(false)}
            >
              <Text style={styles.outOfStockModalButtonText}>ตกลง</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
  scrollView: {
    flex: 1,
    paddingBottom: 120, // เพิ่มพื้นที่สำหรับ bottom navigation
  },
  header: {
    paddingTop: 50,
    paddingBottom: 20,
    paddingHorizontal: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  backButton: {
    marginRight: 15,
    padding: 5,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#2C3E50',
    textShadowColor: '#BDC3C7',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
    flex: 1,
    textAlign: 'center',
  },
  headerRight: {
    width: 34,
  },
  imageContainer: {
    alignItems: 'center',
    paddingVertical: 20,
    backgroundColor: 'white',
    marginBottom: 20,
    borderRadius: 15,
    marginHorizontal: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
  },
  productImage: {
    width: 280,
    height: 280,
    alignSelf: 'center',
  },
  placeholderImage: {
    width: 280,
    height: 280,
    backgroundColor: '#f8f9fa',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#e9ecef',
    borderStyle: 'dashed',
  },
  placeholderText: {
    fontSize: 48,
    color: '#adb5bd',
    marginBottom: 8,
  },
  infoCard: {
    backgroundColor: 'white',
    padding: 20,
    marginBottom: 20,
    borderRadius: 15,
    marginHorizontal: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
  },
  productName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#2C3E50',
    marginBottom: 8,
  },
  brandName: {
    fontSize: 16,
    color: '#2C3E50',
    marginBottom: 12,
    opacity: 0.7,
  },
  categoryBadge: {
    fontSize: 12,
    color: '#2C3E50',
    fontWeight: '600',
    backgroundColor: '#E1EAEE',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  detailsCard: {
    backgroundColor: 'white',
    padding: 20,
    marginBottom: 20,
    borderRadius: 15,
    marginHorizontal: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f8f9fa',
  },
  detailLabel: {
    fontSize: 16,
    color: '#2C3E50',
    fontWeight: '500',
  },
  detailValue: {
    fontSize: 16,
    color: '#2C3E50',
    fontWeight: '600',
  },
  stockValue: {
    color: '#28a745',
  },
  statusValue: {
    color: '#28a745',
  },
  actionButtons: {
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: 'white',
    marginBottom: 20,
    borderRadius: 15,
    marginHorizontal: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
  },
  addToCartButton: {
    backgroundColor: '#2C3E50',
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addToCartButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: '600',
  },
  lastUpdated: {
    paddingHorizontal: 20,
    paddingVertical: 15,
    alignItems: 'center',
  },
  lastUpdatedText: {
    fontSize: 12,
    color: '#999',
  },
  bottomNav: {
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
  navItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 5,
  },
  navIconContainer: {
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
  navText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#E1EAEE',
    textAlign: 'center',
    textShadowColor: '#202D3A',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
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
    padding: 20,
    width: '90%',
    maxHeight: '80%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    paddingBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#E9ECEF',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '600',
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
    marginBottom: 20,
  },
  productImageModal: {
    width: 150,
    height: 150,
    borderRadius: 15,
  },
  productDetailsContainer: {
    marginBottom: 20,
  },
  productNameModal: {
    fontSize: 18,
    fontWeight: '600',
    color: '#2C3E50',
    marginBottom: 8,
    textAlign: 'center',
  },
  productPriceModal: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#27AE60',
    marginBottom: 5,
    textAlign: 'center',
  },
  productCategoryModal: {
    fontSize: 14,
    color: '#7F8C8D',
    marginBottom: 5,
    textAlign: 'center',
  },
  productStockModal: {
    fontSize: 14,
    color: '#E74C3C',
    textAlign: 'center',
  },
  selectionContainer: {
    marginBottom: 20,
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
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#BDC3C7',
    backgroundColor: '#F8F9FA',
  },
  sizeOptionSelected: {
    backgroundColor: '#3498DB',
    borderColor: '#3498DB',
  },
  sizeOptionText: {
    fontSize: 14,
    color: '#2C3E50',
    fontWeight: '500',
  },
  sizeOptionTextSelected: {
    color: 'white',
  },
  quantityContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
  },
  quantityButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F8F9FA',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#BDC3C7',
  },
  quantityButtonDisabled: {
    backgroundColor: '#F5F5F5',
    borderColor: '#E0E0E0',
  },
  quantityText: {
    fontSize: 18,
    fontWeight: '600',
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
    paddingVertical: 15,
    paddingHorizontal: 20,
    backgroundColor: '#F8F9FA',
    borderRadius: 10,
    marginBottom: 20,
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2C3E50',
  },
  totalPrice: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#27AE60',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 15,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#95A5A6',
    alignItems: 'center',
  },
  cancelButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  confirmButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#27AE60',
    alignItems: 'center',
  },
  confirmButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  confirmButtonDisabled: {
    backgroundColor: '#95A5A6',
    opacity: 0.6,
  },
  // Size Details Styles
  sizesSection: {
    marginTop: 15,
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: '#E9ECEF',
  },
  sizesTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2C3E50',
    marginBottom: 10,
  },
  sizeDetailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#F8F9FA',
    borderRadius: 8,
    marginBottom: 8,
  },
  sizeDetailLabel: {
    fontSize: 14,
    color: '#495057',
    fontWeight: '500',
  },
  sizeDetailValue: {
    fontSize: 14,
    color: '#28A745',
    fontWeight: '600',
  },
  // Out of Stock Modal Styles
  outOfStockModalHeader: {
    alignItems: 'center',
    marginBottom: 20,
  },
  outOfStockModalTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#E74C3C',
    marginTop: 15,
    marginBottom: 10,
  },
  outOfStockModalMessage: {
    fontSize: 16,
    color: '#2C3E50',
    textAlign: 'center',
    lineHeight: 24,
  },
  outOfStockModalButton: {
    backgroundColor: '#E74C3C',
    paddingVertical: 12,
    paddingHorizontal: 40,
    borderRadius: 25,
    marginTop: 10,
  },
  outOfStockModalButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default UserProductDetailScreen;

