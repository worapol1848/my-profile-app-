import React, { useState, useEffect } from 'react';
import {
  SafeAreaView,
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Alert,
  Image,
  ScrollView,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';

const API_BASE_URL = 'http://nindam.sytes.net:5001/api';

export default function OrderSuccessScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { token } = useAuth();
  
  const orderId = params.orderId || 'N/A';
  const totalAmount = params.totalAmount || '0.00';
  const [orderDetails, setOrderDetails] = useState<any>(null);
  const [orderItems, setOrderItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Format number with comma separator
  const formatNumber = (num: number | string) => {
    const numValue = typeof num === 'string' ? parseFloat(num) : num;
    return numValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  // Fetch order details
  const fetchOrderDetails = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${API_BASE_URL}/orders/${orderId}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });
      const data = await response.json();
      
      if (response.ok) {
        setOrderDetails(data.order);
        setOrderItems(data.items || []);
      }
    } catch (error) {
      console.error('Error fetching order details:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (orderId && orderId !== 'N/A') {
      fetchOrderDetails();
    }
  }, [orderId]);

  const handleContinueShopping = () => {
    router.push('/user/homeuser');
  };

  const handleViewOrders = () => {
    router.push('/user/OrdersScreen');
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>📋 สั่งซื้อสำเร็จ!</Text>
      </View>

      {/* Success Content */}
      <View style={styles.content}>
        {/* Success Icon */}
        <View style={styles.successIconContainer}>
          <Text style={styles.successIcon}>✅</Text>
        </View>

        {/* Success Message */}
        <Text style={styles.successTitle}>ขอบคุณสำหรับการสั่งซื้อ!</Text>
        <Text style={styles.successMessage}>
          คำสั่งซื้อของคุณได้รับการยืนยันแล้ว
        </Text>

        {/* Order Details */}
        <View style={styles.orderDetails}>
          <Text style={styles.orderDetailsTitle}>รายละเอียดคำสั่งซื้อ</Text>
          
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>เลขที่คำสั่งซื้อ:</Text>
            <Text style={styles.detailValue}>#{orderId}</Text>
          </View>
          
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>ยอดรวม:</Text>
            <Text style={styles.detailValue}>฿{formatNumber(totalAmount)}</Text>
          </View>
          
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>สถานะ:</Text>
            <Text style={[styles.detailValue, styles.statusText]}>รอดำเนินการ</Text>
          </View>
        </View>

        {/* Order Items Section */}
        {orderItems.length > 0 && (
          <View style={styles.itemsSection}>
            <Text style={styles.itemsSectionTitle}>📦 รายการสินค้าที่ซื้อ</Text>
            {orderItems.map((item, index) => (
              <View key={index} style={styles.itemCard}>
                <View style={styles.itemImageContainer}>
                  {item.product_image ? (
                    <Image 
                      source={{ uri: item.product_image }} 
                      style={styles.itemImage}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={styles.placeholderImage}>
                      <Text style={styles.placeholderText}>No Image</Text>
                    </View>
                  )}
                </View>
                <View style={styles.itemDetails}>
                  <Text style={styles.itemName}>{item.product_name}</Text>
                  {item.size_name && (
                    <Text style={styles.itemSize}>ไซต์: {item.size_name}</Text>
                  )}
                  <Text style={styles.itemQuantity}>จำนวน: {item.quantity} ชิ้น</Text>
                  <Text style={styles.itemPrice}>ราคา: ฿{formatNumber(item.price)}/ชิ้น</Text>
                  <Text style={styles.itemSubtotal}>รวม: ฿{formatNumber(item.subtotal)}</Text>
                </View>
              </View>
            ))}
            
            {/* Total Summary */}
            <View style={styles.totalSummary}>
              <Text style={styles.totalItems}>จำนวนสินค้าทั้งหมด: {orderItems.reduce((sum, item) => sum + item.quantity, 0)} ชิ้น</Text>
              <Text style={styles.totalAmount}>ยอดรวมทั้งหมด: ฿{formatNumber(orderDetails?.total_amount || totalAmount)}</Text>
            </View>
          </View>
        )}
      </View>

      {/* Action Buttons */}
      <View style={styles.actionButtons}>
        <TouchableOpacity 
          style={styles.primaryButton} 
          onPress={handleViewOrders}
        >
          <Text style={styles.primaryButtonText}>📄 ดูคำสั่งซื้อ</Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={styles.secondaryButton} 
          onPress={handleContinueShopping}
        >
          <Text style={styles.secondaryButtonText}>🛒 ซื้อสินค้าต่อ</Text>
        </TouchableOpacity>
      </View>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f8f8',
  },
  header: {
    backgroundColor: 'white',
    paddingVertical: 20,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#28a745',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  successIconContainer: {
    alignItems: 'center',
    marginBottom: 30,
  },
  successIcon: {
    fontSize: 80,
    marginBottom: 20,
  },
  successTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
    textAlign: 'center',
    marginBottom: 10,
  },
  successMessage: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginBottom: 30,
    lineHeight: 24,
  },
  orderDetails: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  orderDetailsTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 15,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  detailLabel: {
    fontSize: 14,
    color: '#666',
  },
  detailValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  statusText: {
    color: '#ffc107',
  },
  itemsSection: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  itemsSectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 15,
  },
  itemCard: {
    flexDirection: 'row',
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    padding: 15,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  itemImageContainer: {
    marginRight: 15,
  },
  itemImage: {
    width: 60,
    height: 60,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#dee2e6',
  },
  placeholderImage: {
    width: 60,
    height: 60,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#dee2e6',
    backgroundColor: '#f8f9fa',
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderText: {
    fontSize: 10,
    color: '#6c757d',
    textAlign: 'center',
  },
  itemDetails: {
    flex: 1,
  },
  itemName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  itemSize: {
    fontSize: 14,
    color: '#666',
    marginBottom: 2,
  },
  itemQuantity: {
    fontSize: 14,
    color: '#666',
    marginBottom: 2,
  },
  itemPrice: {
    fontSize: 14,
    color: '#666',
    marginBottom: 2,
  },
  itemSubtotal: {
    fontSize: 15,
    fontWeight: '600',
    color: '#28a745',
  },
  totalSummary: {
    backgroundColor: '#e9ecef',
    borderRadius: 8,
    padding: 15,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#dee2e6',
  },
  totalItems: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 5,
  },
  totalAmount: {
    fontSize: 18,
    fontWeight: '700',
    color: '#28a745',
  },
  actionButtons: {
    padding: 20,
    paddingTop: 0,
  },
  primaryButton: {
    backgroundColor: '#8B5CF6',
    borderRadius: 10,
    paddingVertical: 15,
    alignItems: 'center',
    marginBottom: 15,
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  primaryButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  secondaryButton: {
    backgroundColor: 'white',
    borderRadius: 10,
    paddingVertical: 15,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#8B5CF6',
  },
  secondaryButtonText: {
    color: '#8B5CF6',
    fontSize: 16,
    fontWeight: '600',
  },
});



