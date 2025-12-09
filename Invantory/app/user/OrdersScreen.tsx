import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  SafeAreaView,
  Modal,
} from 'react-native';
import { useRouter, useFocusEffect, Stack } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';

// Define OrderStatus type
type OrderStatus = 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';

const API_BASE_URL = 'http://nindam.sytes.net:5001/api';

interface Order {
  order_id: number;
  total_amount: number;
  status: string;
  payment_method: string;
  shipping_address: string;
  phone_number: string;
  created_at: string;
  updated_at: string;
}

const OrdersScreen = () => {
  const router = useRouter();
  const { user, token, isAdmin } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [receivedOrders, setReceivedOrders] = useState<Order[]>([]);
  const [currentView, setCurrentView] = useState<'all' | 'received'>('all');
  const [loading, setLoading] = useState(true);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [orderToDelete, setOrderToDelete] = useState<Order | null>(null);

  // Format number with comma separator
  const formatNumber = (num: number) => {
    return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${API_BASE_URL}/orders`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      const data = await response.json();
      if (response.ok) {
        const allOrders = data.orders || [];
        const activeOrders = allOrders.filter((order: Order) => order.status !== 'delivered');
        const receivedOrdersList = allOrders.filter((order: Order) => order.status === 'delivered');
        setOrders(activeOrders);
        setReceivedOrders(receivedOrdersList);
        console.log('📋 User Orders - Active:', activeOrders.length, 'Received:', receivedOrdersList.length);
      } else {
        throw new Error(data.error || 'Failed to load orders');
      }
    } catch (error: any) {
      console.error('Fetch orders error:', error);
      Alert.alert('ข้อผิดพลาด', error.message);
    } finally {
      setLoading(false);
    }
  };

  const confirmDelivery = async (orderId: number) => {
    try {
      const response = await fetch(`${API_BASE_URL}/orders/${orderId}/confirm-delivery`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
      });
      if (response.ok) {
        const data = await response.json();
        console.log('✅ Delivery confirmed:', data);
        // Update state immediately
        const orderToMove = orders.find(order => order.order_id === orderId);
        if (orderToMove) {
          const updatedOrder = { ...orderToMove, status: 'delivered', updated_at: new Date().toISOString() };
          setOrders(prevOrders => prevOrders.filter(order => order.order_id !== orderId));
          setReceivedOrders(prevReceived => [updatedOrder, ...prevReceived]);
          setCurrentView('received'); // Navigate to received view
        }
      } else {
        const errorData = await response.json();
        throw new Error(errorData.error || 'ไม่สามารถยืนยันรับสินค้าได้');
      }
    } catch (error: any) {
      console.error('Confirm delivery error:', error);
      Alert.alert('ข้อผิดพลาด', error.message || 'ไม่สามารถยืนยันรับสินค้าได้');
    }
  };

  const confirmDeleteOrder = (order: Order) => {
    setOrderToDelete(order);
    setShowDeleteModal(true);
  };

  const deleteOrder = async () => {
    if (!orderToDelete) return;
    
    try {
      console.log('🗑️ Soft deleting order (User):', orderToDelete.order_id);
      
      // User: Soft delete - ลบออกจาก state เฉยๆ ไม่เรียก API
      // อัปเดต state ทันที - ซ่อนจากหน้า User
      setOrders(prevOrders => {
        const newOrders = prevOrders.filter(order => order.order_id !== orderToDelete.order_id);
        console.log('🗑️ Updated orders (soft delete):', newOrders.length);
        return newOrders;
      });
      
      setReceivedOrders(prevReceived => {
        const newReceived = prevReceived.filter(order => order.order_id !== orderToDelete.order_id);
        console.log('🗑️ Updated received orders (soft delete):', newReceived.length);
        return newReceived;
      });
      
      console.log('✅ Order soft deleted successfully from frontend');
      
      // ปิด Modal และล้างข้อมูล
      setShowDeleteModal(false);
      setOrderToDelete(null);
      
    } catch (error: any) {
      console.error('🗑️ Soft delete order error:', error);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('th-TH', {
      year: 'numeric',
      month: 'short',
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

  useFocusEffect(
    useCallback(() => {
      fetchOrders();
    }, [token])
  );

  if (loading) {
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
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#2C3E50" />
              <Text style={styles.loadingText}>กำลังโหลด...</Text>
            </View>
          </LinearGradient>
        </View>
      </>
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
            <TouchableOpacity 
              style={styles.backButton} 
              onPress={() => router.push('/user/homeuser')}
            >
              <Ionicons name="arrow-back" size={24} color="#2C3E50" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>คำสั่งซื้อของฉัน</Text>
            <View style={styles.headerSpacer} />
          </View>

      {/* Notification Buttons */}
      <View style={styles.notificationButtonsContainer}>
        <TouchableOpacity
          style={[styles.notificationButton, currentView === 'all' && styles.notificationButtonActive]}
          onPress={() => setCurrentView('all')}
        >
          <View style={styles.notificationIconContainer}>
            <Ionicons name="clipboard-outline" size={28} color={currentView === 'all' ? '#5F606B' : '#2C3E50'} />
          </View>
          <Text style={[styles.notificationButtonTitle, currentView === 'all' && styles.notificationButtonTitleActive]}>
            คำสั่งซื้อต่างๆ
          </Text>
          <Text style={styles.notificationButtonCount}>{orders.length}</Text>
          <Text style={styles.notificationButtonSubtitle}>รอดำเนินการ</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.notificationButton, currentView === 'received' && styles.notificationButtonActive]}
          onPress={() => setCurrentView('received')}
        >
          <View style={styles.notificationIconContainer}>
            <Ionicons name="checkmark-circle-outline" size={28} color={currentView === 'received' ? '#5F606B' : '#10b981'} />
          </View>
          <Text style={[styles.notificationButtonTitle, currentView === 'received' && styles.notificationButtonTitleActive]}>
            ได้รับสินค้าแล้ว
          </Text>
          <Text style={styles.notificationButtonCount}>{receivedOrders.length}</Text>
          <Text style={styles.notificationButtonSubtitle}>เสร็จสิ้น</Text>
        </TouchableOpacity>
      </View>

          {/* Orders List */}
          <ScrollView style={styles.ordersList} showsVerticalScrollIndicator={false}>
        <View style={styles.ordersContainer}>
          {(currentView === 'all' ? orders : receivedOrders).map((order) => (
            <View key={order.order_id} style={styles.orderCard}>
              <View style={styles.orderHeader}>
                <Text style={styles.orderNumber}>คำสั่งซื้อ #{order.order_id}</Text>
                <View style={[styles.statusBadge, { backgroundColor: getStatusColor(order.status) }]}>
                  <Text style={styles.orderStatus}>
                    {getStatusText(order.status)}
                  </Text>
                </View>
              </View>

              <View style={styles.orderInfo}>
                <View style={styles.orderDetailRow}>
                  <View style={styles.orderDetailLeft}>
                    <View style={styles.orderDetailIconContainer}>
                      <Ionicons name="cash-outline" size={20} color="#f59e0b" />
                    </View>
                    <Text style={styles.orderDetailLabel}>ยอดรวม:</Text>
                  </View>
                  <Text style={styles.orderDetailValue}>฿{formatNumber(Number(order.total_amount))}</Text>
                </View>
                
                <View style={styles.orderDetailRow}>
                  <View style={styles.orderDetailLeft}>
                    <View style={styles.orderDetailIconContainer}>
                      <Ionicons name="calendar-outline" size={20} color="#2C3E50" />
                    </View>
                    <Text style={styles.orderDetailLabel}>วันที่สั่งซื้อ:</Text>
                  </View>
                  <Text style={styles.orderDetailValue}>{formatDate(order.created_at)}</Text>
                </View>
                
                <View style={styles.orderDetailRow}>
                  <View style={styles.orderDetailLeft}>
                    <View style={styles.orderDetailIconContainer}>
                      <Ionicons name="card-outline" size={20} color="#f59e0b" />
                    </View>
                    <Text style={styles.orderDetailLabel}>วิธีการชำระเงิน:</Text>
                  </View>
                  <Text style={styles.orderDetailValue}>{order.payment_method}</Text>
                </View>
              </View>

              <View style={styles.orderFooter}>
                <TouchableOpacity
                  style={styles.detailsButton}
                  onPress={() => {
                    console.log('🔍 Navigating to OrderDetailScreen');
                    console.log('🔍 Order ID:', order.order_id);
                    console.log('🔍 Order data:', order);
                    router.push({
                      pathname: '/user/OrderDetailScreen',
                      params: { orderId: order.order_id }
                    });
                  }}
                >
                  <Ionicons name="chevron-forward-outline" size={18} color="#fff" />
                  <Text style={styles.detailsButtonText}>ดูรายละเอียด</Text>
                </TouchableOpacity>

                <View style={styles.rightActions}>
                  {/* แสดงปุ่มยืนยันรับสินค้าสำหรับคำสั่งซื้อที่ shipped */}
                  {order.status === 'shipped' && currentView === 'all' && (
                    <TouchableOpacity
                      style={styles.confirmButton}
                      onPress={() => confirmDelivery(order.order_id)}
                    >
                      <Ionicons name="checkmark-circle" size={18} color="#fff" style={styles.buttonIcon} />
                      <Text style={styles.confirmButtonText}>ยืนยันรับสินค้า</Text>
                    </TouchableOpacity>
                  )}

                  {/* แสดงปุ่มลบสำหรับคำสั่งซื้อที่ delivered */}
                  {order.status === 'delivered' && (
                    <TouchableOpacity
                      style={styles.deleteButton}
                      onPress={() => {
                        console.log('🗑️ Delete button pressed for order:', order.order_id);
                        console.log('🗑️ Order status:', order.status);
                        console.log('🗑️ Current view:', currentView);
                        
                        // แสดง Modal ยืนยันการลบ
                        confirmDeleteOrder(order);
                      }}
                    >
                      <Ionicons name="trash-outline" size={16} color="#fff" />
                      <Text style={styles.deleteButtonText}>ลบ</Text>
                    </TouchableOpacity>
                  )}
                </View>

              </View>
            </View>
          ))}

          {(currentView === 'all' ? orders : receivedOrders).length === 0 && (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>
                {currentView === 'all' ? 'ไม่มีคำสั่งซื้อ' : 'ยังไม่ได้รับสินค้า'}
              </Text>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Delete Confirmation Modal */}
      <Modal
        visible={showDeleteModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowDeleteModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>ยืนยันการลบ</Text>
              <TouchableOpacity 
                onPress={() => setShowDeleteModal(false)}
                style={styles.closeButton}
              >
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>
            
            <View style={styles.modalContent}>
              <Text style={styles.modalMessage}>
                คุณแน่ใจหรือไม่ที่จะลบคำสั่งซื้อ #{orderToDelete?.order_id}?
              </Text>
              <Text style={styles.modalSubMessage}>
                การลบจะซ่อนคำสั่งซื้อจากรายการของคุณ แต่ข้อมูลจะยังคงอยู่ในระบบ
              </Text>
            </View>
            
            <View style={styles.modalActions}>
              <TouchableOpacity 
                style={styles.cancelModalButton}
                onPress={() => {
                  setShowDeleteModal(false);
                  setOrderToDelete(null);
                }}
              >
                <Text style={styles.cancelModalButtonText}>ยกเลิก</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={styles.confirmDeleteButton}
                onPress={deleteOrder}
              >
                <Text style={styles.confirmDeleteButtonText}>ยืนยันลบ</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
        </Modal>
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
  header: {
    paddingTop: 50,
    paddingBottom: 20,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    padding: 5,
    marginRight: 10,
  },
  headerTitle: {
    flex: 1,
    fontSize: 24,
    fontWeight: 'bold',
    color: '#2C3E50',
    textShadowColor: '#BDC3C7',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
    textAlign: 'center',
  },
  headerSpacer: {
    width: 40,
  },
  notificationButtonsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 15,
    paddingVertical: 15,
    gap: 10,
  },
  notificationButton: {
    flex: 1,
    backgroundColor: '#fff',
    padding: 18,
    borderRadius: 20,
    alignItems: 'center',
    minHeight: 120,
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
  },
  notificationButtonActive: {
    backgroundColor: '#fff',
    borderWidth: 3,
    borderColor: '#5F606B',
  },
  notificationButtonIcon: {
    fontSize: 24,
    marginBottom: 5,
  },
  notificationIconContainer: {
    marginBottom: 10,
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#E1EAEE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  notificationButtonTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#2C3E50',
    marginBottom: 5,
    textAlign: 'center',
    lineHeight: 18,
  },
  notificationButtonTitleActive: {
    color: '#2C3E50',
    fontWeight: '700',
  },
  notificationButtonCount: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#10b981',
    marginBottom: 3,
  },
  notificationButtonSubtitle: {
    fontSize: 13,
    color: '#666',
    opacity: 0.8,
    textAlign: 'center',
    lineHeight: 16,
  },
  ordersList: {
    flex: 1,
  },
  ordersContainer: {
    padding: 15,
  },
  orderCard: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 20,
    marginBottom: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
    paddingBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  orderNumber: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2C3E50',
  },
  orderStatus: {
    fontSize: 13,
    fontWeight: '600',
    color: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  statusBadge: {
    borderRadius: 12,
  },
  orderInfo: {
    marginBottom: 15,
  },
  orderDetailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingVertical: 4,
  },
  orderDetailLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  orderDetailIconContainer: {
    marginRight: 10,
    width: 32,
    alignItems: 'center',
  },
  orderDetailLabel: {
    fontSize: 15,
    color: '#666',
    opacity: 0.9,
  },
  orderDetailValue: {
    fontSize: 15,
    color: '#2C3E50',
    fontWeight: '600',
  },
  orderFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 10,
  },
  rightActions: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  detailsButton: {
    backgroundColor: '#5F606B',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  detailsButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  confirmButton: {
    backgroundColor: '#10b981',
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  confirmButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  deleteButton: {
    backgroundColor: '#ef4444',
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  deleteButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  buttonIcon: {
    marginRight: 0,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 60,
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 30,
    marginTop: 20,
  },
  emptyText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    opacity: 0.8,
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    width: '85%',
    maxWidth: 400,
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
    marginBottom: 15,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  closeButton: {
    padding: 5,
  },
  closeButtonText: {
    fontSize: 18,
    color: '#666',
    fontWeight: 'bold',
  },
  modalContent: {
    marginBottom: 20,
  },
  modalMessage: {
    fontSize: 16,
    color: '#333',
    marginBottom: 8,
    textAlign: 'center',
  },
  modalSubMessage: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    lineHeight: 20,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  cancelModalButton: {
    flex: 1,
    backgroundColor: '#f3f4f6',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelModalButtonText: {
    fontSize: 16,
    color: '#666',
    fontWeight: '600',
  },
  confirmDeleteButton: {
    flex: 1,
    backgroundColor: '#ef4444',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    alignItems: 'center',
  },
  confirmDeleteButtonText: {
    fontSize: 16,
    color: '#fff',
    fontWeight: '600',
  },
});

export default OrdersScreen;


















