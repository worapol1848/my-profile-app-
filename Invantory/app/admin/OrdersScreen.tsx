import React, { useState, useCallback } from 'react';
import {
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ScrollView,
  Alert,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { Ionicons } from '@expo/vector-icons';

const API_BASE_URL = 'http://nindam.sytes.net:5001/api';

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
  created_at: string;
  updated_at: string;
}

const OrdersScreen = () => {
  const router = useRouter();
  const { user, token, logout, isAdmin } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [purchaseNotifications, setPurchaseNotifications] = useState<any[]>([]);
  const [updatingOrder, setUpdatingOrder] = useState<number | null>(null);
  const [shippedOrders, setShippedOrders] = useState<Order[]>([]); // คำสั่งซื้อที่ส่งแล้ว
  const [completedOrders, setCompletedOrders] = useState<Order[]>([]); // คำสั่งซื้อสำเร็จ
  const [currentView, setCurrentView] = useState<'pending' | 'shipped' | 'completed'>('pending'); // หน้าจอปัจจุบัน
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [orderToDelete, setOrderToDelete] = useState<Order | null>(null);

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

  // Logout function
  const handleLogout = () => {
    console.log('🚪 Logout button pressed in OrdersScreen');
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

  const fetchOrders = async () => {
    try {
      setLoading(true);
      
      // Admin ใช้ endpoint ที่แตกต่างจาก User
      const endpoint = isAdmin() ? `${API_BASE_URL}/admin/orders` : `${API_BASE_URL}/orders`;
      
      const response = await fetch(endpoint, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      const data = await response.json();
      if (response.ok) {
        const allOrders = data.orders || [];
        
        if (isAdmin()) {
          // Admin: แยกคำสั่งซื้อเป็น 3 กลุ่ม
          const pendingOrders = allOrders.filter((order: Order) => order.status === 'pending');
          const shippedOrdersList = allOrders.filter((order: Order) => order.status === 'shipped');
          const completedOrdersList = allOrders.filter((order: Order) => order.status === 'delivered');
          
          setOrders(pendingOrders);
          setShippedOrders(shippedOrdersList);
          setCompletedOrders(completedOrdersList);
          
          console.log('📋 Admin Orders - Pending:', pendingOrders.length, 'Shipped:', shippedOrdersList.length, 'Completed:', completedOrdersList.length);
        } else {
          // User: แสดงคำสั่งซื้อทั้งหมด
          setOrders(allOrders);
          console.log('📋 User Orders:', allOrders.length);
        }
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

  // ดึงข้อมูลการซื้อล่าสุดสำหรับ Admin
  const fetchRecentPurchases = async () => {
    if (!isAdmin()) return;
    
    try {
      const response = await fetch(`${API_BASE_URL}/admin/recent-purchases`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (response.ok) {
        const data = await response.json();
        setPurchaseNotifications(data.purchases || []);
      }
    } catch (error) {
      console.error('Error fetching recent purchases:', error);
    }
  };

  // ฟังก์ชันอัปเดตสถานะการจัดส่ง
  const updateOrderStatus = async (orderId: number, newStatus: string) => {
    try {
      setUpdatingOrder(orderId);
      
      const response = await fetch(`${API_BASE_URL}/admin/orders/${orderId}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: newStatus }),
      });

      if (response.ok) {
        const data = await response.json();
        console.log('✅ Order status updated:', data);
        
        // อัปเดตสถานะใน state
        if (newStatus === 'shipped') {
          // ย้ายคำสั่งซื้อจาก pending ไป shipped
          const orderToMove = orders.find(order => order.order_id === orderId);
          if (orderToMove) {
            const updatedOrder = { ...orderToMove, status: newStatus, updated_at: new Date().toISOString() };
            
            // ลบออกจาก pending orders
            setOrders(prevOrders => prevOrders.filter(order => order.order_id !== orderId));
            
            // เพิ่มเข้า shipped orders
            setShippedOrders(prevShipped => [updatedOrder, ...prevShipped]);
            
            // เด้งไปปุ่มที่ 2 (รอรับสินค้า) ทันที
            setCurrentView('shipped');
          }
        } else {
          // สำหรับสถานะอื่นๆ
          setOrders(prevOrders => 
            prevOrders.map(order => 
              order.order_id === orderId 
                ? { ...order, status: newStatus, updated_at: new Date().toISOString() }
                : order
            )
          );
          
          // เด้งทันที ไม่ต้องรอ Alert
        }
      } else {
        const errorData = await response.json();
        throw new Error(errorData.error || 'ไม่สามารถอัปเดตสถานะได้');
      }
    } catch (error: any) {
      console.error('Update order status error:', error);
      Alert.alert('ข้อผิดพลาด', error.message || 'ไม่สามารถอัปเดตสถานะได้');
    } finally {
      setUpdatingOrder(null);
    }
  };

  // ฟังก์ชันแสดง modal ยืนยันการลบ
  const showDeleteModal = (order: Order) => {
    setOrderToDelete(order);
    setDeleteModalVisible(true);
  };

  // ฟังก์ชันปิด modal
  const hideDeleteModal = () => {
    setDeleteModalVisible(false);
    setOrderToDelete(null);
  };

  // ฟังก์ชันยืนยันการลบคำสั่งซื้อจาก Modal
  const confirmDeleteOrder = async () => {
    if (!orderToDelete) return;

    try {
      const response = await fetch(`${API_BASE_URL}/admin/orders/${orderToDelete.order_id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      const data = await response.json();

      if (response.ok) {
        // Admin: Hard delete - ลบออกจาก DB จริงๆ และอัปเดต state
        setOrders(prevOrders => prevOrders.filter(order => order.order_id !== orderToDelete.order_id));
        setShippedOrders(prevShipped => prevShipped.filter(order => order.order_id !== orderToDelete.order_id));
        setCompletedOrders(prevCompleted => prevCompleted.filter(order => order.order_id !== orderToDelete.order_id));
        
        hideDeleteModal();
        Alert.alert('สำเร็จ', 'ลบคำสั่งซื้อเรียบร้อยแล้ว (ลบออกจากฐานข้อมูล)');
      } else {
        throw new Error(data.error || 'ไม่สามารถลบคำสั่งซื้อได้');
      }
    } catch (error: any) {
      Alert.alert('ข้อผิดพลาด', error.message || 'ไม่สามารถลบคำสั่งซื้อได้');
    }
  };

  useFocusEffect(
    useCallback(() => {
      if (user && token) {
        fetchOrders();
        fetchRecentPurchases();
      }
    }, [user, token])
  );

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending':
        return '#FFA500';
      case 'confirmed':
        return '#4CAF50';
      case 'shipped':
        return '#2196F3';
      case 'delivered':
        return '#00C853';
      case 'cancelled':
        return '#F44336';
      default:
        return '#999';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'pending':
        return '⏳ รอดำเนินการ';
      case 'confirmed':
        return '✅ ยืนยันแล้ว';
      case 'shipped':
        return '🚚 กำลังจัดส่ง';
      case 'delivered':
        return '📦 จัดส่งแล้ว';
      case 'cancelled':
        return '❌ ยกเลิก';
      default:
        return status;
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

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#8B5CF6" />
          <Text style={styles.loadingText}>กำลังโหลดประวัติ...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>📋 ประวัติคำสั่งซื้อ</Text>
        <TouchableOpacity 
          style={styles.logoutButton} 
          onPress={handleLogout}
          activeOpacity={0.7}
        >
          <Ionicons name="log-out-outline" size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* 3 Notification Buttons for Admin */}
      {isAdmin() && (
        <View style={styles.notificationButtonsContainer}>
          {/* ปุ่มที่ 1: คำสั่งซื้อใหม่ */}
          <TouchableOpacity
            style={[styles.notificationButton, currentView === 'pending' && styles.notificationButtonActive]}
            onPress={() => {
              console.log('📋 Navigate to pending orders');
              setCurrentView('pending');
            }}
          >
            <Text style={styles.notificationButtonIcon}>📦</Text>
            <Text style={styles.notificationButtonTitle}>คำสั่งซื้อใหม่</Text>
            <Text style={styles.notificationButtonCount}>{orders.filter(order => order.status === 'pending').length}</Text>
            <Text style={styles.notificationButtonSubtitle}>รอดำเนินการ</Text>
          </TouchableOpacity>

          {/* ปุ่มที่ 2: รอรับสินค้า */}
          <TouchableOpacity
            style={[styles.notificationButton, currentView === 'shipped' && styles.notificationButtonActive]}
            onPress={() => {
              console.log('🚚 Navigate to shipped orders');
              setCurrentView('shipped');
            }}
          >
            <Text style={styles.notificationButtonIcon}>🚚</Text>
            <Text style={styles.notificationButtonTitle}>ส่งสินค้า</Text>
            <Text style={styles.notificationButtonCount}>{shippedOrders.length}</Text>
            <Text style={styles.notificationButtonSubtitle}>
              {shippedOrders.length > 0 ? 'ส่งแล้ว รอ User รับ' : 'ส่งแล้ว รอ User รับ'}
            </Text>
          </TouchableOpacity>

          {/* ปุ่มที่ 3: สั่งซื้อสำเร็จ */}
          <TouchableOpacity
            style={[styles.notificationButton, currentView === 'completed' && styles.notificationButtonActive]}
            onPress={() => {
              console.log('✅ Navigate to completed orders');
              setCurrentView('completed');
            }}
          >
            <Text style={styles.notificationButtonIcon}>✅</Text>
            <Text style={styles.notificationButtonTitle}>สั่งซื้อสำเร็จ</Text>
            <Text style={styles.notificationButtonCount}>{completedOrders.length}</Text>
            <Text style={styles.notificationButtonSubtitle}>ได้รับสินค้าแล้ว</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Orders List Header */}
      {isAdmin() && (
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            📋 {currentView === 'pending' ? 'คำสั่งซื้อที่รอดำเนินการ' : 
                currentView === 'shipped' ? 'คำสั่งซื้อที่ส่งแล้ว' : 
                'คำสั่งซื้อที่สำเร็จแล้ว'}
          </Text>
        </View>
      )}
      
      {(isAdmin() ? 
        (currentView === 'pending' ? orders :
         currentView === 'shipped' ? shippedOrders :
         completedOrders) : orders
      ).length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyIcon}>📦</Text>
          <Text style={styles.emptyText}>
            {isAdmin() ? 'ไม่มีคำสั่งซื้อที่รอดำเนินการ' : 'ยังไม่มีประวัติคำสั่งซื้อ'}
          </Text>
          {!isAdmin() && (
            <TouchableOpacity
              style={styles.shopButton}
              onPress={() => router.push('/(tabs)')}
            >
              <Text style={styles.shopButtonText}>เลือกซื้อสินค้า</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : (
        <ScrollView style={styles.ordersList} showsVerticalScrollIndicator={false}>
          <View style={styles.ordersContainer}>
            {(isAdmin() ? 
              (currentView === 'pending' ? orders :
               currentView === 'shipped' ? shippedOrders :
               completedOrders) : orders
            ).map((order) => (
            <View key={order.order_id} style={styles.orderCard}>
              <View style={styles.orderHeader}>
                <Text style={styles.orderNumber}>คำสั่งซื้อ #{order.order_id}</Text>
                <View style={[styles.statusBadge, { backgroundColor: getStatusColor(order.status) }]}>
                  <Text style={styles.statusText}>{getStatusText(order.status)}</Text>
                </View>
              </View>

              <View style={styles.orderInfo}>
                {isAdmin() && (
                  <View style={styles.orderDetail}>
                    <Text style={styles.orderDetailLabel}>👤 ลูกค้า:</Text>
                    <Text style={styles.orderDetailValue}>{order.username} ({order.email})</Text>
                  </View>
                )}
                
                <View style={styles.orderDetail}>
                  <Text style={styles.orderDetailLabel}>ยอดรวม:</Text>
                  <Text style={styles.orderDetailValue}>฿{formatNumber(Number(order.total_amount))}</Text>
                </View>
                
                <View style={styles.orderDetail}>
                  <Text style={styles.orderDetailLabel}>ชำระเงิน:</Text>
                  <Text style={styles.orderDetailValue}>{getPaymentMethodThai(order.payment_method)}</Text>
                </View>
                
                <View style={styles.orderDetail}>
                  <Text style={styles.orderDetailLabel}>ที่อยู่:</Text>
                  <Text style={styles.orderDetailValue}>{order.shipping_address}</Text>
                </View>
                
              </View>

              <View style={styles.orderFooter}>
                <Text style={styles.orderDate}>{formatDate(order.created_at)}</Text>
                
                {/* Admin Action Buttons */}
                {isAdmin() && (
                  <View style={styles.adminActions}>
                    {/* Ship Order Button - แสดงเฉพาะเมื่อสถานะเป็น pending และอยู่ในหน้า pending */}
                    {order.status === 'pending' && currentView === 'pending' && (
                      <TouchableOpacity 
                        style={[styles.shipButton, updatingOrder === order.order_id && styles.shipButtonDisabled]}
                        onPress={() => {
                          console.log('🚚 Ship button pressed for order:', order.order_id);
                          updateOrderStatus(order.order_id, 'shipped');
                        }}
                        disabled={updatingOrder === order.order_id}
                      >
                        {updatingOrder === order.order_id ? (
                          <ActivityIndicator color="#fff" size="small" />
                        ) : (
                          <Text style={styles.shipButtonText}>🚚 ทำการส่งสินค้า</Text>
                        )}
                      </TouchableOpacity>
                    )}
                    
                    {/* Shipped Status Button - แสดงเมื่อสถานะเป็น shipped */}
                    {order.status === 'shipped' && currentView === 'shipped' && (
                      <TouchableOpacity 
                        style={styles.shippedButton}
                        disabled={true}
                      >
                        <Text style={styles.shippedButtonText}>✅ ส่งแล้ว รอ User รับ</Text>
                      </TouchableOpacity>
                    )}
                    
                    {/* Completed Status Button - แสดงเมื่อสถานะเป็น delivered */}
                    {order.status === 'delivered' && currentView === 'completed' && (
                      <TouchableOpacity 
                        style={styles.completedButton}
                        disabled={true}
                      >
                        <Text style={styles.completedButtonText}>🎉 สำเร็จแล้ว</Text>
                      </TouchableOpacity>
                    )}
                    
                    <TouchableOpacity 
                      style={styles.detailsButton}
                      onPress={() => {
                        console.log('📋 View details button pressed:', order.order_id);
                        router.push({
                          pathname: '/admin/OrderDetailScreen',
                          params: { orderId: order.order_id }
                        });
                      }}
                    >
                      <Text style={styles.detailsButtonText}>ดูรายละเอียด →</Text>
                    </TouchableOpacity>

                    {/* แสดงปุ่มลบเฉพาะในหน้า "สั่งซื้อสำเร็จ" */}
                    {currentView === 'completed' && (
                      <TouchableOpacity 
                        style={styles.deleteButton}
                        onPress={() => showDeleteModal(order)}
                      >
                        <Text style={styles.deleteButtonText}>🗑️ ลบ</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                )}
                
                {/* User View Details Button */}
                {!isAdmin() && (
                  <TouchableOpacity 
                    style={styles.detailsButton}
                    onPress={() => {
                      console.log('📋 View details button pressed:', order.order_id);
                      router.push({
                        pathname: '/user/OrderDetailScreen',
                        params: { orderId: order.order_id }
                      });
                    }}
                  >
                    <Text style={styles.detailsButtonText}>ดูรายละเอียด →</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          ))}
          </View>
        </ScrollView>
      )}

      {/* Delete Confirmation Modal */}
      <Modal
        visible={deleteModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={hideDeleteModal}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>ยืนยันการลบคำสั่งซื้อ</Text>
            </View>
            
            <View style={styles.modalBody}>
              <Text style={styles.modalMessage}>
                คุณแน่ใจหรือไม่ที่จะลบคำสั่งซื้อ #{orderToDelete?.order_id}?
              </Text>
              <Text style={styles.modalWarning}>
                ⚠️ การลบจะลบข้อมูลออกจากฐานข้อมูลและไม่สามารถกู้คืนได้
              </Text>
            </View>
            
            <View style={styles.modalActions}>
              <TouchableOpacity 
                style={styles.modalCancelButton}
                onPress={hideDeleteModal}
              >
                <Text style={styles.modalCancelText}>ยกเลิก</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={styles.modalDeleteButton}
                onPress={confirmDeleteOrder}
              >
                <Text style={styles.modalDeleteText}>ยืนยันลบ</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
  logoutButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoutText: {
    fontSize: 20,
    color: '#ff4444',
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
    backgroundColor: '#8B5CF6',
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 10,
  },
  shopButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  ordersList: {
    flex: 1,
    padding: 15,
  },
  orderCard: {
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
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 15,
    paddingBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  orderId: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  orderDate: {
    fontSize: 12,
    color: '#999',
  },
  customerInfo: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
    marginBottom: 2,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  statusText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
  },
  orderDetails: {
    marginBottom: 10,
  },
  orderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  orderLabel: {
    fontSize: 14,
    color: '#666',
    flex: 1,
  },
  orderValue: {
    fontSize: 14,
    color: '#333',
    flex: 2,
    textAlign: 'right',
  },
  orderAmount: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#8B5CF6',
  },
  detailsButton: {
    marginTop: 10,
    paddingVertical: 10,
    alignItems: 'center',
    backgroundColor: '#f3e8ff',
    borderRadius: 8,
    alignSelf: 'flex-end', // จัดปุ่มไปด้านขวา
    minWidth: 120, // กำหนดความกว้างขั้นต่ำ
  },
  detailsButtonText: {
    color: '#8B5CF6',
    fontSize: 14,
    fontWeight: '600',
  },
  adminActions: {
    marginTop: 10,
    gap: 10,
    alignItems: 'flex-end', // จัดปุ่มไปด้านขวา
  },
  shipButton: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: '#10b981',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#10b981',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
    alignSelf: 'flex-end', // จัดปุ่มไปด้านขวา
    minWidth: 140, // กำหนดความกว้างขั้นต่ำ
  },
  shipButtonDisabled: {
    backgroundColor: '#6b7280',
  },
  shipButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  shippedButton: {
    backgroundColor: '#10b981',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    marginBottom: 8,
    alignItems: 'center',
    alignSelf: 'flex-end', // จัดปุ่มไปด้านขวา
    minWidth: 140, // กำหนดความกว้างขั้นต่ำ
  },
  shippedButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  completedButton: {
    backgroundColor: '#8b5cf6',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    marginBottom: 8,
    alignItems: 'center',
    alignSelf: 'flex-end', // จัดปุ่มไปด้านขวา
    minWidth: 140, // กำหนดความกว้างขั้นต่ำ
  },
  completedButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  notificationsContainer: {
    backgroundColor: '#f0f9ff',
    margin: 15,
    padding: 15,
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#10b981',
  },
  notificationsTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#065f46',
    marginBottom: 10,
  },
  notificationItem: {
    backgroundColor: 'white',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  notificationText: {
    fontSize: 14,
    color: '#333',
    marginBottom: 4,
  },
  notificationTime: {
    fontSize: 12,
    color: '#666',
  },
  // Shipped Orders Styles
  shippedOrdersContainer: {
    backgroundColor: '#f0fdf4',
    margin: 15,
    padding: 15,
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#10b981',
  },
  shippedOrdersTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#065f46',
    marginBottom: 10,
  },
  shippedOrderItem: {
    backgroundColor: 'white',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  shippedOrderContent: {
    flex: 1,
  },
  shippedOrderText: {
    fontSize: 14,
    color: '#333',
    marginBottom: 4,
    fontWeight: '600',
  },
  shippedOrderTime: {
    fontSize: 12,
    color: '#10b981',
  },
  shippedOrderDetailsButton: {
    backgroundColor: '#8b5cf6',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  shippedOrderDetailsButtonText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
  },
  // Notification Buttons Styles
  notificationButtonsContainer: {
    flexDirection: 'row',
    padding: 15,
    gap: 10,
  },
  notificationButton: {
    flex: 1,
    backgroundColor: '#fef3c7', // สีเหลืองอ่อน
    padding: 15,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#f59e0b', // สีเหลือง
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  notificationButtonActive: {
    backgroundColor: '#fbbf24', // สีเหลืองเข้มขึ้น
    borderColor: '#d97706', // สีเหลืองเข้มขึ้น
    shadowOpacity: 0.2,
    elevation: 5,
  },
  notificationButtonIcon: {
    fontSize: 24,
    marginBottom: 8,
  },
  notificationButtonTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#92400e', // สีน้ำตาลเข้ม
    marginBottom: 4,
    textAlign: 'center',
  },
  notificationButtonCount: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#10b981', // สีเขียว
    marginBottom: 4,
  },
  notificationButtonSubtitle: {
    fontSize: 12,
    color: '#92400e', // สีน้ำตาลเข้ม
    textAlign: 'center',
  },
  // Section Header Styles
  sectionHeader: {
    paddingHorizontal: 15,
    paddingVertical: 10,
    backgroundColor: '#f8f9fa',
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#495057',
  },
  ordersContainer: {
    paddingHorizontal: 15,
    paddingBottom: 20,
  },
  // User-like UI styles
  orderNumber: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  orderInfo: {
    marginVertical: 12,
  },
  orderDetail: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  orderDetailLabel: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  orderDetailValue: {
    fontSize: 14,
    color: '#333',
    flex: 1,
    textAlign: 'right',
  },
  deleteButton: {
    backgroundColor: '#ef4444',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    alignSelf: 'flex-end',
    minWidth: 80,
  },
  deleteButtonText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  orderFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    width: '100%',
    maxWidth: 400,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  modalHeader: {
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    textAlign: 'center',
  },
  modalBody: {
    padding: 20,
  },
  modalMessage: {
    fontSize: 16,
    color: '#333',
    textAlign: 'center',
    marginBottom: 10,
    lineHeight: 22,
  },
  modalWarning: {
    fontSize: 14,
    color: '#FF6B6B',
    textAlign: 'center',
    fontWeight: '500',
  },
  modalActions: {
    flexDirection: 'row',
    padding: 20,
    gap: 12,
  },
  modalCancelButton: {
    flex: 1,
    backgroundColor: '#f0f0f0',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  modalCancelText: {
    color: '#333',
    fontSize: 16,
    fontWeight: '600',
  },
  modalDeleteButton: {
    flex: 1,
    backgroundColor: '#FF4444',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalDeleteText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default OrdersScreen;



