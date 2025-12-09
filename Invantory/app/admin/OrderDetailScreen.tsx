import React, { useState, useCallback } from 'react';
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
  Modal,
} from 'react-native';
import { useRouter, useLocalSearchParams, useFocusEffect, Stack } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';

const API_BASE_URL = 'http://nindam.sytes.net:5001';

interface OrderItem {
  id: number;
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
  username: string;
  email: string;
  total_amount: number;
  status: string;
  payment_method: string;
  shipping_address: string;
  phone_number: string;
  notes: string;
  slip_image?: string;
  created_at: string;
  updated_at: string;
  items: OrderItem[];
}

const OrderDetailScreen = () => {
  const router = useRouter();
  const { orderId } = useLocalSearchParams();
  const { user, token, isAdmin } = useAuth();

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [slipPreviewVisible, setSlipPreviewVisible] = useState(false);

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
      
      console.log('🔍 Request headers:', { 'Authorization': `Bearer ${token}` });
      
      console.log('🔍 Response status:', response.status);
      console.log('🔍 Response ok:', response.ok);
      
      const data = await response.json();
      console.log('🔍 Response data:', data);
      
      if (response.ok) {
        console.log('📋 Order details fetched successfully:', data);
        console.log('📋 Order items:', data.items);
        
        // ใช้ข้อมูลที่ API ส่งมาโดยตรง (เหมือนของ user)
        const orderWithItems = {
          ...data.order,
          items: data.items || []
        };
        
        console.log('📋 Setting order with items:', orderWithItems);
        setOrder(orderWithItems);
      } else {
        console.error('❌ API Error:', data);
        console.error('❌ Response status:', response.status);
        console.error('❌ Response headers:', response.headers);
        
        // เก็บ response text ก่อนเพื่อใช้ใน error message
        const errorText = await response.text();
        console.error('❌ Response text:', errorText);
        
        throw new Error(data.error || `API Error ${response.status}: ${errorText}`);
      }
    } catch (error: any) {
      console.error('❌ Fetch order details error:', error);
      console.error('❌ Error message:', error.message);
      console.error('❌ Error stack:', error.stack);
      
      // แสดงข้อความ debug ที่มีประโยชน์มากขึ้น
      const errorMessage = error.message || 'ไม่สามารถโหลดรายละเอียดคำสั่งซื้อได้';
      console.log('🔍 Error details - OrderId:', orderId, 'Token:', token ? 'Present' : 'Missing');
      console.log('🔍 API URL attempted:', `${API_BASE_URL}/api/orders/${orderId}`);
      
      // ไม่แสดง Alert เพื่อให้ดู debug logs ก่อน
      console.log('🔍 Error occurred but not showing alert - check console for details');
    } finally {
      setLoading(false);
    }
  };

  const updateOrderStatus = async (newStatus: string) => {
    if (!order || !orderId) return;
    try {
      setUpdatingStatus(true);
      const response = await fetch(`${API_BASE_URL}/api/admin/orders/${orderId}`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      if (response.ok) {
        const data = await response.json();
        console.log('✅ Order status updated:', data);
        setOrder(prevOrder => prevOrder ? { ...prevOrder, status: newStatus, updated_at: new Date().toISOString() } : null);
        router.push('/admin/OrdersScreen');
      } else {
        const errorData = await response.json();
        throw new Error(errorData.error || 'ไม่สามารถอัปเดตสถานะได้');
      }
    } catch (error: any) {
      console.error('Update order status error:', error);
      Alert.alert('ข้อผิดพลาด', error.message || 'ไม่สามารถอัปเดตรายละเอียดคำสั่งซื้อได้');
    } finally {
      setUpdatingStatus(false);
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
          <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
            <Text style={styles.backButtonText}>กลับ</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
            <Text style={styles.backButtonText}>← กลับ</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>รายละเอียดคำสั่งซื้อ</Text>
          <View style={styles.headerSpacer} />
        </View>

        {/* Debug Info */}
        {(() => {
          console.log('🔍 Admin OrderDetailScreen - Full order object:', order);
          console.log('🔍 Order keys:', Object.keys(order));
          return null;
        })()}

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

        {/* Customer Info */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>👤 ข้อมูลลูกค้า</Text>
          
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>ชื่อผู้ใช้:</Text>
            <Text style={styles.infoValue}>{order.username || '-'}</Text>
          </View>
          
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>อีเมล:</Text>
            <Text style={styles.infoValue}>{order.email || '-'}</Text>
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

        {/* Delivery Info */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>🚚 ข้อมูลการจัดส่ง</Text>
          
          {(() => {
            // แยกข้อมูลที่อยู่จัดส่ง
            const addressParts = order.shipping_address?.split(' | ') || [];
            const fullName = addressParts[0] || '-';
            const phone = addressParts[1] || order.phone_number || '-';
            const address = addressParts[2] || '-';
            const district = addressParts[3] || '-';
            const subdistrict = addressParts[4] || '-';
            const province = addressParts[5] || '-';
            const postalCode = addressParts[6] || '-';
            
            console.log('🔍 Address parts:', addressParts);
            console.log('🔍 Full address:', order.shipping_address);
            
            return (
              <>
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>ชื่อผู้รับ:</Text>
                  <Text style={styles.infoValue}>{fullName}</Text>
                </View>
                
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>เบอร์โทร:</Text>
                  <Text style={styles.infoValue}>{phone}</Text>
                </View>
                
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>บ้านเลขที่:</Text>
                  <Text style={styles.infoValue}>{address}</Text>
                </View>
                
                {district !== '-' && (
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>อำเภอ/เขต:</Text>
                    <Text style={styles.infoValue}>{district}</Text>
                  </View>
                )}
                
                {subdistrict !== '-' && (
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>ตำบล/แขวง:</Text>
                    <Text style={styles.infoValue}>{subdistrict}</Text>
                  </View>
                )}
                
                {province !== '-' && (
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>จังหวัด:</Text>
                    <Text style={styles.infoValue}>{province}</Text>
                  </View>
                )}
                
                {postalCode !== '-' && (
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>รหัสไปรษณีย์:</Text>
                    <Text style={styles.infoValue}>{postalCode}</Text>
                  </View>
                )}
                
                {/* แสดงที่อยู่เต็มถ้าข้อมูลไม่ครบ */}
                {addressParts.length < 3 && (
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>ที่อยู่เต็ม:</Text>
                    <Text style={styles.infoValue}>{order.shipping_address}</Text>
                  </View>
                )}
              </>
            );
          })()}
        </View>

        {/* Order Items */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>📦 รายการสินค้าที่ซื้อ ({order.items?.length || 0} รายการ)</Text>
          {order.items && order.items.length > 0 ? (
            order.items.map((item, index) => (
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
            ))
          ) : (
            <View style={styles.emptyItemsContainer}>
              <Text style={styles.emptyItemsText}>ไม่พบรายการสินค้า</Text>
            </View>
          )}
          
          {/* Order Summary */}
          {order.items && order.items.length > 0 && (
            <View style={styles.orderSummary}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>จำนวนสินค้าทั้งหมด:</Text>
                <Text style={styles.summaryValue}>{order.items.reduce((total, item) => total + item.quantity, 0)} ชิ้น</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>ยอดรวมทั้งสิ้น:</Text>
                <Text style={styles.summaryTotal}>฿{formatNumber(Number(order.total_amount))}</Text>
              </View>
            </View>
          )}
        </View>

        {/* Slip Image Section */}
        {order.slip_image && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>📷 หลักฐานการโอนเงิน</Text>
            <TouchableOpacity 
              style={styles.slipImageContainer}
              onPress={() => setSlipPreviewVisible(true)}
            >
              <Image 
                source={{ uri: order.slip_image }} 
                style={styles.slipImage}
                resizeMode="cover"
              />
            </TouchableOpacity>
            <Text style={styles.slipImageText}>แตะที่รูปเพื่อขยายเต็มจอ</Text>
          </View>
        )}

        {/* Admin Actions */}
        {isAdmin() && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>⚙️ การจัดการ</Text>
            
            <View style={styles.actionButtons}>
              {order.status === 'pending' && (
                <TouchableOpacity
                  style={[styles.actionButton, styles.shipButton]}
                  onPress={() => updateOrderStatus('shipped')}
                  disabled={updatingStatus}
                >
                  {updatingStatus ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <Text style={styles.actionButtonText}>🚚 ทำการส่งสินค้า</Text>
                  )}
                </TouchableOpacity>
              )}
              
              {order.status === 'shipped' && (
                <TouchableOpacity
                  style={[styles.actionButton, styles.deliveredButton]}
                  onPress={() => updateOrderStatus('delivered')}
                  disabled={updatingStatus}
                >
                  {updatingStatus ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <Text style={styles.actionButtonText}>✅ ยืนยันการส่งมอบ</Text>
                  )}
                </TouchableOpacity>
              )}
              
              {order.status === 'delivered' && (
                <View style={styles.completedContainer}>
                  <Text style={styles.completedText}>✅ คำสั่งซื้อสำเร็จแล้ว</Text>
                </View>
              )}
            </View>
          </View>
        )}
      </ScrollView>

      {/* Fullscreen Slip Preview Modal */}
      <Modal visible={slipPreviewVisible} transparent animationType="fade" onRequestClose={() => setSlipPreviewVisible(false)}>
        <View style={styles.previewBackdrop}>
          {order?.slip_image && (
            <Image 
              source={{ uri: order.slip_image }} 
              style={styles.previewImage} 
              resizeMode="contain" 
            />
          )}
          <TouchableOpacity 
            style={styles.previewCloseFab} 
            onPress={() => setSlipPreviewVisible(false)}
          >
            <Text style={styles.previewCloseText}>✕</Text>
          </TouchableOpacity>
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
  actionButtons: {
    gap: 10,
  },
  actionButton: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    alignItems: 'center',
  },
  shipButton: {
    backgroundColor: '#8B5CF6',
  },
  deliveredButton: {
    backgroundColor: '#10b981',
  },
  actionButtonText: {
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
  orderSummary: {
    marginTop: 15,
    paddingTop: 15,
    borderTopWidth: 2,
    borderTopColor: '#e9ecef',
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  summaryLabel: {
    fontSize: 16,
    color: '#333',
    fontWeight: '500',
  },
  summaryValue: {
    fontSize: 16,
    color: '#666',
    fontWeight: '600',
  },
  summaryTotal: {
    fontSize: 18,
    color: '#10b981',
    fontWeight: 'bold',
  },
  slipImageContainer: {
    alignItems: 'center',
    marginBottom: 10,
  },
  slipImage: {
    width: 200,
    height: 150,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#e0e0e0',
  },
  slipImageText: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
  },
  previewBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewImage: {
    width: '90%',
    height: '80%',
  },
  previewCloseFab: {
    position: 'absolute',
    top: 50,
    right: 20,
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewCloseText: {
    color: 'white',
    fontSize: 24,
    fontWeight: 'bold',
  },
});

export default OrderDetailScreen;











































