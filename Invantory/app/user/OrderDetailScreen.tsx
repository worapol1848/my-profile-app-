import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  SafeAreaView,
  Image,
} from 'react-native';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';

const API_BASE_URL = 'http://nindam.sytes.net:5001';

interface OrderItem {
  id: number;
  product_id: number;
  product_name: string;
  quantity: number;
  price: number;
  subtotal: number;
  image?: string;
  product_image?: string;
  product_full_name?: string;
  category?: string;
  brand?: string;
  sizes?: string;
  size_name?: string;
  productCode?: string;
  orderName?: string;
}

interface Order {
  order_id: number;
  user_id: number; 
  total_amount: number;
  status: string;
  payment_method: string;
  shipping_address: string;
  phone_number: string;
  notes: string;
  created_at: string;
  updated_at: string;
  items: OrderItem[];
}

const OrderDetailScreen = () => {
  const router = useRouter();
  const { orderId } = useLocalSearchParams();
  const { user, token } = useAuth();

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirmingDelivery, setConfirmingDelivery] = useState(false);

  // Format number with comma separator
  const formatNumber = (num: number) => {
    return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  // แปลง payment method เป็นภาษาไทย
  const getPaymentMethodThai = (method: string) => {
    switch (method) {
      case 'cash': return 'เงินสด';
      case 'bank': return 'ธนาคาร';
      case 'card': return 'เครดิต';
      case 'เงินสด': return 'เงินสด';
      case 'ธนาคาร': return 'ธนาคาร';
      case 'เครดิต': return 'เครดิต';
      default: return method || 'เงินสด';
    }
  };

  const fetchOrderDetails = async () => {
    if (!orderId) {
      console.log('❌ No orderId provided');
      return;
    }
    
    console.log('🔍 Fetching order details for orderId:', orderId);
    console.log('🔍 API URL:', `${API_BASE_URL}/api/orders/${orderId}`);
    console.log('🔍 Token:', token ? 'Present' : 'Missing');
    
    try {
      setLoading(true);
      const response = await fetch(`${API_BASE_URL}/api/orders/${orderId}`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      
      console.log('🔍 Response status:', response.status);
      console.log('🔍 Response ok:', response.ok);
      
      const data = await response.json();
      console.log('🔍 Response data:', data);
      
      if (response.ok) {
        console.log('📋 Order details fetched successfully:', data);
        console.log('📋 Order items:', data.items);
        
        // รวม items เข้ากับ order
        const orderWithItems = {
          ...data.order,
          items: data.items || []
        };
        
        console.log('📋 Setting order with items:', orderWithItems);
        setOrder(orderWithItems);
      } else {
        console.error('❌ API Error:', data);
        throw new Error(data.error || 'Failed to load order details');
      }
    } catch (error: any) {
      console.error('❌ Fetch order details error:', error);
      console.error('❌ Error message:', error.message);
      console.error('❌ Error stack:', error.stack);
      
      // ไม่แสดง Alert เพื่อให้ดู debug logs ก่อน
      // Alert.alert('ข้อผิดพลาด', error.message || 'ไม่สามารถโหลดรายละเอียดคำสั่งซื้อได้');
    } finally {
      setLoading(false);
    }
  };

  const confirmDelivery = async () => {
    if (!order) {
      console.log('❌ No order to confirm delivery');
      return;
    }
    
    console.log('📦 Starting confirm delivery for order:', order.order_id);
    console.log('📦 Current order status:', order.status);
    console.log('📦 Token available:', !!token);
    
    try {
      setConfirmingDelivery(true);
      
      const response = await fetch(`${API_BASE_URL}/api/orders/${order.order_id}/confirm-delivery`, {
        method: 'PUT',
        headers: { 
          'Authorization': `Bearer ${token}`, 
          'Content-Type': 'application/json' 
        },
      });
      
      console.log('📦 Response status:', response.status);
      console.log('📦 Response ok:', response.ok);
      
      const data = await response.json();
      console.log('📦 Response data:', data);
      
      if (response.ok) {
        console.log('✅ Delivery confirmed successfully:', data);
        
        // Update local state
        setOrder(prevOrder => prevOrder ? { ...prevOrder, status: 'delivered' } : null);
        
        // Show success message
        Alert.alert(
          'สำเร็จ', 
          'ยืนยันรับสินค้าเรียบร้อยแล้ว', 
          [
            {
              text: 'ตกลง',
              onPress: () => router.replace('/user/OrdersScreen')
            }
          ]
        );
      } else {
        console.error('❌ API Error:', data);
        throw new Error(data.error || 'ไม่สามารถยืนยันรับสินค้าได้');
      }
    } catch (error: any) {
      console.error('❌ Confirm delivery error:', error);
      console.error('❌ Error message:', error.message);
      console.error('❌ Error stack:', error.stack);
      
      Alert.alert(
        'ข้อผิดพลาด', 
        error.message || 'ไม่สามารถยืนยันรับสินค้าได้ กรุณาลองใหม่อีกครั้ง'
      );
    } finally {
      setConfirmingDelivery(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchOrderDetails();
    }, [orderId])
  );

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('th-TH', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'pending': return 'รอดำเนินการ';
      case 'confirmed': return 'ยืนยันแล้ว';
      case 'shipped': return 'ส่งสินค้าแล้ว';
      case 'delivered': return 'ได้รับสินค้าแล้ว';
      case 'cancelled': return 'ยกเลิก';
      default: return status;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return '#f59e0b';
      case 'confirmed': return '#3b82f6';
      case 'shipped': return '#8b5cf6';
      case 'delivered': return '#10b981';
      case 'cancelled': return '#ef4444';
      default: return '#6b7280';
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#8B5CF6" />
          <Text style={styles.loadingText}>กำลังโหลด...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!order) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>ไม่พบข้อมูลคำสั่งซื้อ</Text>
          <Text style={styles.debugText}>OrderId: {orderId}</Text>
          <Text style={styles.debugText}>Loading: {loading ? 'true' : 'false'}</Text>
          <Text style={styles.debugText}>Token: {token ? 'Present' : 'Missing'}</Text>
          <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
            <Text style={styles.backButtonText}>กลับ</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
            <Text style={styles.backButtonText}>← กลับ</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>รายละเอียดคำสั่งซื้อ</Text>
          <View style={styles.headerSpacer} />
        </View>

        {/* Order Info */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>📋 ข้อมูลคำสั่งซื้อ</Text>
          
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>หมายเลขคำสั่งซื้อ:</Text>
            <Text style={styles.infoValue}>#{order.order_id}</Text>
          </View>
          
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>สถานะ:</Text>
            <Text style={[styles.statusText, { color: getStatusColor(order.status) }]}>
              {getStatusText(order.status)}
            </Text>
          </View>
          
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>วันที่สั่งซื้อ:</Text>
            <Text style={styles.infoValue}>{formatDate(order.created_at)}</Text>
          </View>
          
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>อัปเดตล่าสุด:</Text>
            <Text style={styles.infoValue}>{formatDate(order.updated_at)}</Text>
          </View>
          
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>ยอดรวม:</Text>
            <Text style={styles.totalAmount}>฿{formatNumber(Number(order.total_amount))}</Text>
          </View>
        </View>

        {/* Delivery Info */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>🚚 ข้อมูลการจัดส่ง</Text>
          
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>ที่อยู่จัดส่ง:</Text>
            <Text style={styles.infoValue}>{order.shipping_address?.split(' | ')[2] || order.shipping_address}</Text>
          </View>
          
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>เบอร์โทร:</Text>
            <Text style={styles.infoValue}>{order.shipping_address?.split(' | ')[1] || order.phone_number || '-'}</Text>
          </View>
          
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>ชื่อผู้รับ:</Text>
            <Text style={styles.infoValue}>{order.shipping_address?.split(' | ')[0] || '-'}</Text>
          </View>
          
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>วิธีการชำระเงิน:</Text>
            <Text style={styles.infoValue}>{getPaymentMethodThai(order.payment_method)}</Text>
          </View>
          
          {order.notes && (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>หมายเหตุ:</Text>
              <Text style={styles.infoValue}>{order.notes}</Text>
            </View>
          )}
        </View>

        {/* Order Items */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>📦 รายการสินค้าที่ซื้อ</Text>
          {(() => {
            console.log('🔍 Order items debug:', order.items);
            return null;
          })()}
          {order.items && order.items.length > 0 ? (
            order.items.map((item, index) => {
              console.log('🔍 Item debug:', item);
              return (
              <View key={index} style={styles.itemCard}>
                <View style={styles.itemImageContainer}>
                  {item.product_image && item.product_image !== 'null' && item.product_image !== '' ? (
                    <Image 
                      source={{ uri: item.product_image }} 
                      style={styles.itemImage}
                      onError={() => console.log('❌ Image load error for:', item.product_image)}
                    />
                  ) : (
                    <View style={[styles.itemImage, styles.placeholderImage]}>
                      <Text style={styles.placeholderText}>📦</Text>
                    </View>
                  )}
                </View>
                
                <View style={styles.itemInfo}>
                  <Text style={styles.itemName}>
                    {item.product_full_name || item.product_name}
                  </Text>
                  
                  {/* Product Details */}
                  <View style={styles.productDetails}>
                    {item.category && (
                      <Text style={styles.productDetail}>📂 {item.category}</Text>
                    )}
                    {item.brand && (
                      <Text style={styles.productDetail}>🏷️ {item.brand}</Text>
                    )}
                    {item.size_name && (
                      <Text style={styles.productDetail}>📏 ไซต์: {item.size_name}</Text>
                    )}
                    {item.productCode && (
                      <Text style={styles.productDetail}>🔢 รหัส: {item.productCode}</Text>
                    )}
                    {item.orderName && (
                      <Text style={styles.productDetail}>📝 ชื่อสั่งซื้อ: {item.orderName}</Text>
                    )}
                  </View>
                  
                  {/* Order Details */}
                  <View style={styles.orderDetails}>
                    <Text style={styles.itemQuantity}>จำนวน: {item.quantity} ชิ้น</Text>
                    <Text style={styles.itemPricePerUnit}>ราคา: ฿{formatNumber(Number(item.price))}/ชิ้น</Text>
                  </View>
                </View>
                
                <View style={styles.itemTotalContainer}>
                  <Text style={styles.itemTotalLabel}>รวม</Text>
                  <Text style={styles.itemTotal}>฿{formatNumber(Number(item.subtotal))}</Text>
                </View>
              </View>
              );
            })
          ) : (
            <View style={styles.emptyItemsContainer}>
              <Text style={styles.emptyItemsText}>ไม่พบรายการสินค้า</Text>
            </View>
          )}
        </View>


        {/* Action Button */}
        {order.status === 'shipped' && (
          <View style={styles.card}>
            <TouchableOpacity
              style={[styles.confirmButton, confirmingDelivery && styles.disabledButton]}
              onPress={confirmDelivery}
              disabled={confirmingDelivery}
            >
              {confirmingDelivery ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.confirmButtonText}>✅ ยืนยันรับสินค้า</Text>
              )}
            </TouchableOpacity>
          </View>
        )}

        {order.status === 'delivered' && (
          <View style={styles.card}>
            <View style={styles.completedContainer}>
              <Text style={styles.completedText}>✅ ได้รับสินค้าเรียบร้อยแล้ว</Text>
            </View>
          </View>
        )}
      </ScrollView>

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
    marginTop: 10,
    fontSize: 16,
    color: '#666',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorText: {
    fontSize: 18,
    color: '#ef4444',
    marginBottom: 20,
  },
  debugText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginBottom: 10,
  },
  scrollView: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },
  backButton: {
    padding: 5,
  },
  backButtonText: {
    fontSize: 16,
    color: '#8B5CF6',
    fontWeight: '600',
  },
  headerTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    textAlign: 'center',
  },
  headerSpacer: {
    width: 50,
  },
  card: {
    backgroundColor: '#fff',
    margin: 15,
    padding: 20,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 15,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  infoLabel: {
    fontSize: 14,
    color: '#666',
    flex: 1,
  },
  infoValue: {
    fontSize: 14,
    color: '#333',
    flex: 2,
    textAlign: 'right',
  },
  statusText: {
    fontSize: 14,
    fontWeight: '600',
  },
  totalAmount: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#10b981',
  },
  itemCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  itemInfo: {
    flex: 1,
  },
  itemName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  productDetails: {
    marginBottom: 8,
  },
  productDetail: {
    fontSize: 12,
    color: '#666',
    marginBottom: 2,
    backgroundColor: '#f8f9fa',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    alignSelf: 'flex-start',
  },
  orderDetails: {
    flexDirection: 'row',
    gap: 15,
  },
  itemQuantity: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  itemPricePerUnit: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  itemTotalContainer: {
    alignItems: 'flex-end',
  },
  itemTotalLabel: {
    fontSize: 12,
    color: '#666',
  },
  itemTotal: {
    fontSize: 16,
    fontWeight: '600',
    color: '#10b981',
  },
  confirmButton: {
    backgroundColor: '#10b981',
    paddingVertical: 15,
    paddingHorizontal: 20,
    borderRadius: 8,
    alignItems: 'center',
  },
  disabledButton: {
    backgroundColor: '#9ca3af',
  },
  confirmButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  completedContainer: {
    padding: 15,
    backgroundColor: '#f0fdf4',
    borderRadius: 8,
    alignItems: 'center',
  },
  completedText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#10b981',
  },
  addressText: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
  phoneSection: {
    marginBottom: 15,
  },
  phoneTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  phoneText: {
    fontSize: 14,
    color: '#666',
  },
  notesSection: {
    marginBottom: 15,
  },
  notesTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  notesText: {
    fontSize: 14,
    color: '#666',
  },
  itemsCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 20,
    marginBottom: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 15,
  },
  emptyItemsText: {
    fontSize: 16,
    color: '#999',
    textAlign: 'center',
    paddingVertical: 20,
  },
  emptyItemsContainer: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  itemImageContainer: {
    marginRight: 15,
  },
  itemImage: {
    width: 60,
    height: 60,
    borderRadius: 8,
    backgroundColor: '#f0f0f0',
  },
  placeholderImage: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderText: {
    fontSize: 24,
    color: '#999',
  },
  productCard: {
    flexDirection: 'row',
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    padding: 15,
    marginBottom: 12,
    alignItems: 'center',
  },
  productImageContainer: {
    marginRight: 15,
  },
  productImagePlaceholder: {
    width: 60,
    height: 60,
    borderRadius: 8,
    backgroundColor: '#e9ecef',
    justifyContent: 'center',
    alignItems: 'center',
  },
  productImageIcon: {
    fontSize: 24,
    color: '#6c757d',
  },
  productInfoContainer: {
    flex: 1,
  },
  productName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  productPrice: {
    fontSize: 14,
    color: '#8B5CF6',
    fontWeight: '500',
    marginBottom: 2,
  },
  productQuantity: {
    fontSize: 12,
    color: '#666',
  },
  productTotalContainer: {
    alignItems: 'flex-end',
  },
  productTotalText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#8B5CF6',
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 15,
    paddingTop: 15,
    borderTopWidth: 2,
    borderTopColor: '#e9ecef',
  },
  totalLabel: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  totalAmount: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#8B5CF6',
  },
  actionsCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 20,
    marginBottom: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  actionButton: {
    backgroundColor: '#8B5CF6',
    paddingVertical: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 10,
  },
  actionButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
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

export default OrderDetailScreen;

