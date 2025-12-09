import React, { useState, useCallback } from 'react';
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
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

const API_BASE_URL = 'http://nindam.sytes.net:5001/api';

interface CartItem {
  cart_id: number;
  product_id: number;
  name: string;
  price: number;
  quantity: number;
  image: string;
  total_stock: number;
  category: string;
  brand: string;
  size_name: string;
  size_id: number;
  size_stock: number;
}

const CartScreen = () => {
  const router = useRouter();
  const { user, token, logout } = useAuth();
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState<number | null>(null);

  // Format number with comma separator
  const formatNumber = (num: number) => {
    return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  // Logout function
  const handleLogout = () => {
    console.log('🚪 Logout button pressed in CartScreen');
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

  // Fetch cart items
  const fetchCart = async () => {
    try {
      console.log('🛒 Fetching cart items...');
      console.log('🛒 Token:', token ? 'Present' : 'Missing');
      
      setLoading(true);
      
      const response = await fetch(`${API_BASE_URL}/cart`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      console.log('🛒 Cart response status:', response.status);
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Failed to load cart' }));
        throw new Error(errorData.error || 'Failed to load cart');
      }
      
      const data = await response.json();
      console.log('🛒 Cart response data:', data);
      
      const items = data.cartItems || [];
      console.log('🛒 Setting cart items:', items.length, 'items');
      console.log('🛒 Items details:', items.map((i: any) => ({ cart_id: i.cart_id, name: i.name })));
      
      // Update state ทันที
      setCartItems(items);
    } catch (error: any) {
      console.error('🛒 Fetch cart error:', error);
      Alert.alert('ข้อผิดพลาด', error.message);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      console.log('🛒 useFocusEffect called');
      console.log('🛒 User:', user);
      console.log('🛒 Token:', !!token);
      
      if (user && token) {
        console.log('🛒 Calling fetchCart...');
        fetchCart();
      } else {
        console.log('🛒 User or token missing, not fetching cart');
      }
    }, [user, token])
  );

  // Update quantity
  const updateQuantity = async (cart_id: number, newQuantity: number) => {
    if (newQuantity < 1) return;

    try {
      setUpdating(cart_id);
      const response = await fetch(`${API_BASE_URL}/cart/${cart_id}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ quantity: newQuantity }),
      });

      const data = await response.json();
      if (response.ok) {
        await fetchCart();
      } else {
        throw new Error(data.error || 'Failed to update');
      }
    } catch (error: any) {
      Alert.alert('ข้อผิดพลาด', error.message);
    } finally {
      setUpdating(null);
    }
  };

  // Remove item from cart
  const removeItem = async (cart_id: number, productName: string) => {
    console.log('🗑️ Remove item function called with:', cart_id, productName);
    console.log('🗑️ Current token:', token ? 'Present' : 'Missing');
    
    if (!cart_id || cart_id === null || cart_id === undefined || isNaN(Number(cart_id))) {
      console.error('🗑️ ERROR: cart_id is missing or invalid!', cart_id);
      Alert.alert('ข้อผิดพลาด', 'ไม่พบรหัสสินค้าในตะกร้า');
      return;
    }
    
    const cartIdNum = Number(cart_id);
    
    try {
      console.log('🗑️ Deleting cart item:', cartIdNum);
      console.log('🗑️ Delete URL:', `${API_BASE_URL}/cart/${cartIdNum}`);
      console.log('🗑️ Token:', token ? 'Present' : 'Missing');
      
      const response = await fetch(`${API_BASE_URL}/cart/${cartIdNum}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      console.log('🗑️ Delete response status:', response.status);
      
      let data: any = {};
      try {
        const text = await response.text();
        console.log('🗑️ Delete response text:', text);
        if (text) {
          data = JSON.parse(text);
        }
      } catch (parseError) {
        console.error('🗑️ Error parsing response:', parseError);
      }
      
      console.log('🗑️ Delete response data:', data);
      
      if (response.ok) {
        console.log('🗑️ Delete successful, refreshing cart...');
        // Refresh cart ทันที
        await fetchCart();
        Alert.alert('สำเร็จ', 'ลบสินค้าออกจากตะกร้าเรียบร้อยแล้ว');
      } else {
        const errorMsg = data.error || data.message || `Failed to remove (status: ${response.status})`;
        console.error('🗑️ Delete failed:', errorMsg);
        Alert.alert('ข้อผิดพลาด', errorMsg);
      }
    } catch (error: any) {
      console.error('🗑️ Delete error:', error);
      Alert.alert('ข้อผิดพลาด', error.message || 'ไม่สามารถลบสินค้าได้');
    }
  };

  // Remove multiple items from cart (for grouped items)
  const removeAllGroupedItems = async (cart_ids: number[], productName: string) => {
    console.log('🗑️ Remove all grouped items called with:', cart_ids, productName);
    
    Alert.alert(
      'ยืนยันการลบ',
      `ต้องการลบ "${productName}" ออกจากตะกร้าหรือไม่?`,
      [
        { text: 'ยกเลิก', style: 'cancel' },
        {
          text: 'ลบ',
          style: 'destructive',
          onPress: async () => {
            try {
              // แปลง cart_ids เป็น number ทั้งหมด
              const validCartIds = cart_ids
                .map(id => Number(id))
                .filter(id => !isNaN(id) && id > 0);
              
              console.log('🗑️ Valid cart_ids to delete:', validCartIds);
              
              if (validCartIds.length === 0) {
                throw new Error('ไม่พบรหัสสินค้าที่ถูกต้อง');
              }
              
              // ลบทั้งหมดพร้อมกัน
              const deletePromises = validCartIds.map(cartId => 
                fetch(`${API_BASE_URL}/cart/${cartId}`, {
                  method: 'DELETE',
                  headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json',
                  },
                })
              );
              
              const responses = await Promise.all(deletePromises);
              const allSuccess = responses.every(res => res.ok);
              
              console.log('🗑️ Delete responses:', responses.map(r => r.status));
              
              if (allSuccess) {
                console.log('🗑️ All items deleted successfully, refreshing cart...');
                // Refresh cart ทันที
                await fetchCart();
                Alert.alert('สำเร็จ', 'ลบสินค้าออกจากตะกร้าเรียบร้อยแล้ว');
              } else {
                // ตรวจสอบ error จาก responses
                const errors = await Promise.all(
                  responses.map(async (res, idx) => {
                    if (!res.ok) {
                      try {
                        const text = await res.text();
                        const errorData = text ? JSON.parse(text) : { error: 'Failed to remove' };
                        return `Item ${idx + 1}: ${errorData.error || errorData.message || `Status ${res.status}`}`;
                      } catch {
                        return `Item ${idx + 1}: Failed (Status ${res.status})`;
                      }
                    }
                    return null;
                  })
                );
                const errorMessages = errors.filter(Boolean).join('\n');
                Alert.alert('ข้อผิดพลาด', errorMessages || 'ไม่สามารถลบสินค้าบางรายการได้');
              }
            } catch (error: any) {
              console.error('🗑️ Delete error:', error);
              Alert.alert('ข้อผิดพลาด', error.message || 'ไม่สามารถลบสินค้าได้');
            }
          },
        },
      ]
    );
  };

  // Group cart items by product_id and size
  const groupCartItems = () => {
    const grouped: { [key: string]: CartItem[] } = {};
    
    cartItems.forEach(item => {
      const key = `${item.product_id}-${item.size_name || 'no-size'}`;
      if (!grouped[key]) {
        grouped[key] = [];
      }
      grouped[key].push(item);
    });
    
    return Object.values(grouped).map(group => {
      const firstItem = group[0];
      const totalQuantity = group.reduce((sum, item) => sum + item.quantity, 0);
      
      return {
        ...firstItem,
        quantity: totalQuantity,
        cart_id: firstItem.cart_id, // เก็บ cart_id ไว้ด้วย
        cart_ids: group.map(item => item.cart_id)
      };
    });
  };

  // Calculate total
  const calculateTotal = () => {
    return cartItems.reduce((sum, item) => sum + (Number(item.price || 0) * item.quantity), 0);
  };

  // Navigate to checkout
  const handleCheckout = () => {
    console.log('🛒 Handle checkout called');
    console.log('🛒 Cart items length:', cartItems.length);
    console.log('🛒 Cart items:', cartItems);
    
    console.log('🛒 Navigating to checkout...');
    try {
      router.push('/user/CheckoutScreen');
    } catch (error) {
      console.error('🛒 Navigation error:', error);
      Alert.alert('Error', 'Cannot navigate to checkout screen');
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#3A3E58" />
          <Text style={styles.loadingText}>กำลังโหลดตะกร้า...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backIcon}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>ตะกร้าสินค้า</Text>
        <View style={styles.headerRight}>
          <TouchableOpacity 
            onPress={async () => {
              console.log('🚪 CartScreen: Logout button pressed directly');
              try {
                console.log('🚪 CartScreen: Calling logout directly...');
                await logout();
                console.log('🚪 CartScreen: Logout successful, navigating...');
                router.replace('/LoginScreen');
              } catch (error) {
                console.error('🚪 CartScreen: Direct logout error:', error);
                Alert.alert('ข้อผิดพลาด', 'ไม่สามารถออกจากระบบได้');
              }
            }} 
            style={styles.logoutButton}
          >
            <Text style={styles.logoutIcon}>Logout</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Cart Items */}
      {console.log('🛒 Rendering cart screen, cartItems.length:', cartItems.length)}
      {cartItems.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>ตะกร้าสินค้าว่างเปล่า</Text>
          <TouchableOpacity
            style={styles.shopButton}
            onPress={() => router.push('/(tabs)')}
          >
            <Text style={styles.shopButtonText}>เลือกซื้อสินค้า</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <ScrollView style={styles.itemsList} contentContainerStyle={styles.scrollContent}>
            {cartItems.map((item, index) => {
              console.log('🛒 Rendering cart item:', item.cart_id, item.name);
              return (
              <View key={`cart-${item.cart_id}-${index}`} style={styles.cartItem}>
                {item.image ? (
                  <Image source={{ uri: item.image }} style={styles.itemImage} />
                ) : (
                  <View style={[styles.itemImage, styles.placeholderImage]}>
                    <Text style={styles.placeholderText}>No Image</Text>
                  </View>
                )}

                <View style={styles.itemDetails}>
                  <Text style={styles.itemName} numberOfLines={2}>
                    {item.name}
                  </Text>
                  <Text style={styles.itemBrand}>{item.brand || 'Unknown Brand'}</Text>
                  <Text style={styles.itemPrice}>฿{formatNumber(Number(item.price || 0))}</Text>
                  {item.size_name && (
                    <Text style={styles.itemSize}>ไซต์: {item.size_name}</Text>
                  )}
                  {item.size_name && item.size_stock !== null ? (
                    <Text style={styles.itemStock}>คงเหลือ: {item.size_stock} ชิ้น (ไซต์ {item.size_name})</Text>
                  ) : (
                    <Text style={styles.itemStock}>คงเหลือ: {item.total_stock} ชิ้น</Text>
                  )}

                  {/* Quantity Display (Read-only) */}
                  <View style={styles.quantityRow}>
                    <View style={styles.quantityDisplay}>
                      <Text style={styles.quantityText}>จำนวน: {item.quantity} ชิ้น</Text>
                    </View>

                    {/* Remove Button */}
                    <TouchableOpacity
                      style={styles.removeButton}
                      onPress={async (e) => {
                        e.stopPropagation();
                        e.preventDefault();
                        
                        if (!item.cart_id) {
                          return;
                        }
                        
                        const cartId = Number(item.cart_id);
                        if (isNaN(cartId) || cartId <= 0) {
                          return;
                        }
                        
                        // ลบทันทีโดยไม่ต้องยืนยัน (เพื่อให้ทำงานได้แน่นอน)
                        try {
                          if (!token) {
                            Alert.alert('ข้อผิดพลาด', 'กรุณาเข้าสู่ระบบใหม่');
                            return;
                          }
                          
                          // ลบจาก state ทันที (optimistic update)
                          setCartItems(prevItems => {
                            const filtered = prevItems.filter(i => i.cart_id !== cartId);
                            return filtered;
                          });
                          
                          // เรียก API DELETE
                          const response = await fetch(`${API_BASE_URL}/cart/${cartId}`, {
                            method: 'DELETE',
                            headers: {
                              'Authorization': `Bearer ${token}`,
                              'Content-Type': 'application/json',
                            },
                          });

                          const responseText = await response.text();
                          const data = responseText ? JSON.parse(responseText) : {};
                          
                          if (response.ok || response.status === 200 || response.status === 204) {
                            // Refresh cart จาก server
                            await fetchCart();
                          } else {
                            // ถ้า API ล้มเหลว ให้ refresh cart เพื่อ restore state
                            await fetchCart();
                          }
                        } catch (error: any) {
                          // Refresh cart เพื่อ restore state
                          await fetchCart();
                        }
                      }}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.removeButtonText}>ลบ</Text>
                    </TouchableOpacity>
                  </View>

                  <Text style={styles.subtotal}>
                    รวม: ฿{formatNumber(Number(item.price || 0) * item.quantity)}
                  </Text>
                </View>
              </View>
            )})}
          </ScrollView>

          {/* Total and Checkout */}
          <View style={styles.footer}>
            <View style={styles.totalContainer}>
              <Text style={styles.totalLabel}>ยอดรวมทั้งหมด:</Text>
              <Text style={styles.totalAmount}>฿{formatNumber(calculateTotal())}</Text>
            </View>
            <TouchableOpacity style={styles.checkoutButton} onPress={handleCheckout}>
              <Text style={styles.checkoutButtonText}>ดำเนินการชำระเงิน</Text>
            </TouchableOpacity>
          </View>
        </>
      )}

      {/* Bottom Navigation */}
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
        
        <TouchableOpacity style={styles.navItem}>
          <LinearGradient
            colors={['#FAFAFA', '#E1EAEE']}
            style={styles.navIconContainer}
            start={{ x: 0.187, y: 0.378 }}
            end={{ x: 0.9, y: 0.9 }}
          >
            <Ionicons name="cart-outline" size={20} color="#2C3E50" />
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
    </SafeAreaView>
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
    color: '#333',
  },
  homeButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  homeIcon: {
    fontSize: 24,
    color: '#3A3E58',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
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
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  emptyIcon: {
    fontSize: 80,
    marginBottom: 20,
  },
  emptyText: {
    fontSize: 18,
    color: '#999',
    marginBottom: 30,
  },
  shopButton: {
    backgroundColor: '#28a745',
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 10,
  },
  shopButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  itemsList: {
    flex: 1,
    padding: 15,
    paddingBottom: 120, // เพิ่มพื้นที่สำหรับ bottom navigation
  },
  scrollContent: {
    paddingBottom: 100, // เพิ่ม padding เพื่อไม่ให้ถูกบังโดย bottom nav
  },
  cartItem: {
    flexDirection: 'row',
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 15,
    marginBottom: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  itemImage: {
    width: 120,
    height: 120,
    borderRadius: 10,
    backgroundColor: '#f0f0f0',
  },
  placeholderImage: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderText: {
    fontSize: 40,
  },
  itemDetails: {
    flex: 1,
    marginLeft: 15,
  },
  itemDetailsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  itemDetailsMain: {
    flex: 1,
    marginRight: 10,
  },
  itemName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  itemBrand: {
    fontSize: 14,
    color: '#999',
    marginBottom: 4,
  },
  itemPrice: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#28a745',
    marginBottom: 4,
  },
  itemStock: {
    fontSize: 12,
    color: '#666',
    marginBottom: 10,
  },
  itemSize: {
    fontSize: 12,
    color: '#3498DB',
    marginTop: 2,
    fontWeight: '600',
  },
  quantityContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  quantityButton: {
    width: 35,
    height: 35,
    borderRadius: 17.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quantityButtonGradient: {
    width: 35,
    height: 35,
    borderRadius: 17.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quantityButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
  quantityText: {
    fontSize: 16,
    fontWeight: '600',
    marginHorizontal: 15,
    minWidth: 30,
    textAlign: 'center',
  },
  removeButton: {
    backgroundColor: '#ff4444',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 6,
    minWidth: 50,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    zIndex: 10,
  },
  removeButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  removeButtonNew: {
    backgroundColor: '#ff4444',
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 8,
    marginTop: 10,
    alignSelf: 'flex-start',
  },
  removeButtonTextNew: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  subtotal: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  footer: {
    backgroundColor: 'white',
    padding: 20,
    paddingBottom: 100, // เพิ่ม padding เพื่อไม่ให้ถูกบังโดย bottom nav
    borderTopWidth: 1,
    borderTopColor: '#e9ecef',
  },
  totalContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 15,
  },
  totalLabel: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  totalAmount: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#28a745',
  },
  checkoutButton: {
    backgroundColor: '#28a745',
    paddingVertical: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
  checkoutButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: '600',
  },
  // Bottom Navigation Styles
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
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logoutButton: {
    padding: 8,
  },
  itemDetails: {
    flex: 1,
    marginLeft: 15,
  },
  quantityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: 8,
    zIndex: 1,
  },
  quantityDisplay: {
    backgroundColor: '#f8f9fa',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    flex: 1,
    marginRight: 10,
    alignItems: 'center',
  },
});

export default CartScreen;

