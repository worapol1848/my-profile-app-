import React, { useState, useEffect, useCallback } from 'react';
import {
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ScrollView,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';

const API_BASE_URL = 'http://nindam.sytes.net:5001';

interface Product {
  id: number;
  name: string;
  total_stock: number;
  category: string;
  location: string;
  image: string;
  status: string;
  brand: string;
  productCode: string;
  available_sizes: string;
}

const NotificationsScreen = () => {
  const router = useRouter();
  const { user, token, isAdmin } = useAuth();
  const [lowStockProducts, setLowStockProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // ดึงข้อมูลสินค้าที่เหลือน้อย
  const fetchLowStockProducts = async () => {
    try {
      setLoading(true);
      
      console.log('🔔 Fetching low stock products...');
      console.log('🔔 API URL:', `${API_BASE_URL}/api/admin/low-stock`);
      console.log('🔔 Token available:', !!token);
      
      if (!token) {
        throw new Error('ไม่พบ token การเข้าสู่ระบบ');
      }
      
      const response = await fetch(`${API_BASE_URL}/api/admin/low-stock`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      console.log('🔔 Response status:', response.status);

      if (response.status === 401) {
        const errorData = await response.json().catch(() => ({}));
        if (errorData.expired || errorData.error?.includes('expired')) {
          Alert.alert('Token หมดอายุ', 'กรุณาเข้าสู่ระบบใหม่', [
            {
              text: 'OK',
              onPress: async () => {
                router.replace('/LoginScreen');
              },
            },
          ]);
          return;
        }
      }

      if (!response.ok) {
        const errorText = await response.text();
        console.error('🔔 Error response:', errorText);
        throw new Error('ไม่สามารถดึงข้อมูลสินค้าได้');
      }

      const data = await response.json();
      console.log('🔔 Response data:', data);
      
      if (!data.success) {
        throw new Error(data.error || 'ไม่สามารถดึงข้อมูลสินค้าได้');
      }

      const products: Product[] = data.products || [];
      console.log('🔔 Low stock products:', products.length);
      
      setLowStockProducts(products);
    } catch (error: any) {
      console.error('🔔 Error fetching products:', error);
      Alert.alert('ข้อผิดพลาด', error.message || 'ไม่สามารถดึงข้อมูลสินค้าได้');
    } finally {
      setLoading(false);
    }
  };

  // Pull to refresh
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchLowStockProducts();
    setRefreshing(false);
  }, []);

  // Initial load
  useEffect(() => {
    fetchLowStockProducts();
  }, []);

  // Focus effect for refresh
  useFocusEffect(
    useCallback(() => {
      fetchLowStockProducts();
    }, [])
  );

  const handleViewProduct = (productId: number) => {
    console.log('👁️ View product:', productId);
    if (isAdmin()) {
      router.push(`/admin/ProductDetailScreen?productId=${productId}`);
    } else {
      router.push(`/user/UserProductDetailScreen?productId=${productId}`);
    }
  };


  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Text style={styles.backIcon}>←</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>🔔 แจ้งเตือน</Text>
          <View style={styles.placeholder} />
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#8B5CF6" />
          <Text style={styles.loadingText}>กำลังโหลด...</Text>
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
        <Text style={styles.headerTitle}>🔔 แจ้งเตือน</Text>
        <View style={styles.placeholder} />
      </View>

      {/* Summary */}
      <View style={styles.summaryCard}>
        <View style={styles.summaryContent}>
          <Text style={styles.summaryTitle}>สินค้าเหลือน้อย</Text>
          <Text style={styles.summaryCount}>{lowStockProducts.length} รายการ</Text>
          <Text style={styles.summarySubtitle}>สินค้าที่เหลือน้อยกว่า 5 ชิ้น</Text>
        </View>
        <View style={styles.summaryIcon}>
          <Text style={styles.iconText}>⚠️</Text>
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
        {lowStockProducts.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyTitle}>ไม่มีสินค้าเหลือน้อย</Text>
            <Text style={styles.emptySubtitle}>สินค้าทั้งหมดมีสต็อกเพียงพอ</Text>
          </View>
        ) : (
          lowStockProducts.map((product) => (
            <View key={product.id} style={styles.productCard}>
              <View style={styles.productInfo}>
                <Text style={styles.productName}>{product.name}</Text>
                <Text style={styles.productCategory}>{product.category || 'ไม่มีหมวดหมู่'}</Text>
                <Text style={styles.productLocation}>📍 {product.location || 'ไม่มีที่ตั้ง'}</Text>
                {product.available_sizes && (
                  <Text style={styles.productSizes}>📏 ขนาด: {product.available_sizes}</Text>
                )}
              </View>
              
              <View style={styles.stockInfo}>
                <View style={styles.stockBadge}>
                  <Text style={styles.stockText}>เหลือ {product.total_stock} ชิ้น</Text>
                </View>
                <Text style={styles.productCode}>{product.productCode || 'ไม่มีรหัส'}</Text>
              </View>

              {/* Action Buttons */}
              <View style={styles.actionButtons}>
                <TouchableOpacity 
                  style={styles.viewButton}
                  onPress={() => handleViewProduct(product.id)}
                >
                  <Text style={styles.viewButtonText}>👁️ ดู</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f8f8',
  },

  // Header Styles
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
    color: '#8B5CF6',
    fontWeight: 'bold',
  },

  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },

  placeholder: {
    width: 40,
  },

  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },

  loadingText: {
    fontSize: 16,
    color: '#666',
    marginTop: 10,
  },

  // Summary Card
  summaryCard: {
    flexDirection: 'row',
    backgroundColor: 'white',
    margin: 20,
    padding: 20,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },

  summaryContent: {
    flex: 1,
  },

  summaryTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },

  summaryCount: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FF6B6B',
    marginBottom: 4,
  },

  summarySubtitle: {
    fontSize: 12,
    color: '#666',
  },

  summaryIcon: {
    justifyContent: 'center',
    alignItems: 'center',
  },

  iconText: {
    fontSize: 32,
  },

  // Products List
  productsList: {
    flex: 1,
    paddingHorizontal: 20,
  },

  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },

  emptyIcon: {
    fontSize: 48,
    marginBottom: 16,
  },

  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },

  emptySubtitle: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },

  // Product Card
  productCard: {
    backgroundColor: 'white',
    marginBottom: 15,
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },

  productInfo: {
    marginBottom: 12,
  },

  productName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },

  productCategory: {
    fontSize: 14,
    color: '#666',
    marginBottom: 2,
  },

  productLocation: {
    fontSize: 12,
    color: '#999',
    marginBottom: 2,
  },
  
  productSizes: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },

  stockInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },

  stockBadge: {
    backgroundColor: '#FFE4E1',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },

  stockText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FF6B6B',
  },

  productCode: {
    fontSize: 12,
    color: '#999',
  },

  // Action Buttons
  actionButtons: {
    flexDirection: 'row',
    gap: 10,
  },

  viewButton: {
    flex: 1,
    backgroundColor: '#8B5CF6',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
  },

  viewButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
});

export default NotificationsScreen;
