import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  SafeAreaView,
  Image,
} from 'react-native';
import { useRouter, Stack } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import AsyncStorage from '@react-native-async-storage/async-storage';

const API_BASE_URL = 'http://nindam.sytes.net:5001';

interface BestSellingProduct {
  product_id: number;
  name: string;
  image: string;
  brand: string;
  category: string;
  total_quantity_sold: number;
  total_revenue: number;
  total_orders: number;
  price: number;
}

const BestSellingProductsScreen = () => {
  const router = useRouter();
  const { token } = useAuth();
  
  const [products, setProducts] = useState<BestSellingProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<{
    totalProducts: number;
    totalRevenue: number;
  }>({ totalProducts: 0, totalRevenue: 0 });
  const [sortBy, setSortBy] = useState<'quantity' | 'revenue'>('quantity');

  // Format number with comma separator
  const formatNumber = (num: number) => {
    return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  // Get rank emoji
  const getRankEmoji = (rank: number) => {
    switch (rank) {
      case 1: return '🥇';
      case 2: return '🥈';
      case 3: return '🥉';
      default: return `#${rank}`;
    }
  };

  // Get rank color
  const getRankColor = (rank: number) => {
    switch (rank) {
      case 1: return '#FFD700';
      case 2: return '#C0C0C0';
      case 3: return '#CD7F32';
      default: return '#6B7280';
    }
  };

  const fetchBestSellingProducts = async () => {
    try {
      setLoading(true);
      setError(null);
      console.log('📊 Fetching best selling products...');
      console.log('📊 Sort by:', sortBy);
      
      // Get token from context or AsyncStorage
      let authToken = token;
      if (!authToken) {
        authToken = await AsyncStorage.getItem('token');
        console.log('📊 Token from AsyncStorage:', !!authToken);
      }
      console.log('📊 Token available:', !!authToken);
      console.log('📊 Token preview:', authToken ? authToken.substring(0, 20) + '...' : 'null');
      console.log('📊 Token length:', authToken ? authToken.length : 0);
      
      // ใช้ endpoint ที่ถูกต้องตามที่ backend สร้างไว้
      const endpoint = sortBy === 'quantity' 
        ? `${API_BASE_URL}/api/admin/sales/best-selling`
        : `${API_BASE_URL}/api/admin/sales/top-revenue`;
      
      console.log('📊 API URL:', endpoint);
      
      if (!authToken) {
        throw new Error('ไม่พบ token การเข้าสู่ระบบ');
      }
      
      const response = await fetch(`${endpoint}?limit=100`, {
        headers: { 
          'Authorization': `Bearer ${authToken}`,
          'Content-Type': 'application/json'
        },
      });
      
      console.log('📊 Response status:', response.status);
      
      const contentType = response.headers.get('content-type');
      console.log('📊 Content-Type:', contentType);
      
      if (!response.ok) {
        const text = await response.text();
        console.error('❌ HTTP Error:', response.status, text);
        throw new Error(`HTTP ${response.status}: ${text}`);
      }
      
      if (!contentType || !contentType.includes('application/json')) {
        const text = await response.text();
        console.error('❌ Non-JSON response:', text);
        throw new Error('Server ส่งข้อมูลที่ไม่ใช่ JSON กลับมา');
      }
      
      const data = await response.json();
      console.log('📊 Full response data:', JSON.stringify(data, null, 2));
      console.log('📊 Response success:', data.success);
      console.log('📊 Products array:', data.products);
      console.log('📊 Products count:', data.products?.length || 0);
      
      if (!data.success) {
        throw new Error(data.error || 'ไม่สามารถโหลดข้อมูลได้');
      }
      
      // Ensure products is an array
      const productsArray = Array.isArray(data.products) ? data.products : [];
      
      if (productsArray.length === 0) {
        console.warn('⚠️ No products found in response');
      }
      
      // Map ข้อมูลให้ตรงกับ interface
      const mappedProducts = productsArray.map((product: any, index: number) => ({
        product_id: product.product_id,
        name: product.name || 'Unknown Product',
        image: product.image || '',
        brand: product.brand || 'ไม่มีแบรนด์',
        category: product.category || '',
        total_quantity_sold: parseInt(product.total_quantity_sold || 0),
        total_revenue: parseFloat(product.total_revenue || 0),
        total_orders: parseInt(product.total_orders || 0),
        price: parseFloat(product.price || 0),
      }));
      
      console.log('✅ Best selling products fetched successfully:', mappedProducts.length, 'products');
      console.log('✅ Sample product:', mappedProducts[0] || 'No products');
      setProducts(mappedProducts);
      
      // Calculate stats
      const totalRevenue = mappedProducts.reduce((sum: number, product: BestSellingProduct) => 
        sum + product.total_revenue, 0);
      const totalQuantity = mappedProducts.reduce((sum: number, product: BestSellingProduct) => 
        sum + product.total_quantity_sold, 0);
      setStats({
        totalProducts: mappedProducts.length,
        totalRevenue: totalRevenue
      });
    } catch (error: any) {
      console.error('❌ Fetch best selling products error:', error);
      console.error('❌ Error details:', {
        message: error.message,
        stack: error.stack,
        name: error.name
      });
      
      // ถ้า error เป็น network error ให้แสดงข้อความที่เข้าใจง่าย
      let errorMessage = 'ไม่สามารถโหลดข้อมูลสินค้าขายดีที่สุดได้';
      if (error.message?.includes('Failed to fetch') || error.message?.includes('Network')) {
        errorMessage = 'ไม่สามารถเชื่อมต่อกับเซิร์ฟเวอร์ได้ กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ต';
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBestSellingProducts();
  }, [sortBy]);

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

  if (error) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>❌ {error}</Text>
          <Text style={styles.debugText}>Debug Info:</Text>
          <Text style={styles.debugText}>Token: {token ? 'Available' : 'Not Available'}</Text>
          <Text style={styles.debugText}>Token Length: {token ? token.length : 0}</Text>
          <Text style={styles.debugText}>Sort By: {sortBy}</Text>
          <Text style={styles.debugText}>API URL: {sortBy === 'quantity' ? `${API_BASE_URL}/api/admin/sales/best-selling` : `${API_BASE_URL}/api/admin/sales/top-revenue`}</Text>
          <Text style={styles.debugText}>Error Type: {error.includes('Database') ? 'Database Connection Issue' : 'API Error'}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={fetchBestSellingProducts}>
            <Text style={styles.retryButtonText}>ลองใหม่</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <>
      <Stack.Screen 
        options={{
          headerShown: false,
        }}
      />
      <SafeAreaView style={styles.container}>
        <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
              <Text style={styles.backButtonText}>← กลับ</Text>
            </TouchableOpacity>
            <Text style={styles.headerTitle}>🏆 สินค้าขายดีที่สุด</Text>
            <View style={styles.headerSpacer} />
          </View>

        {/* Sort Toggle */}
        <View style={styles.sortContainer}>
          <Text style={styles.sortLabel}>เรียงตาม:</Text>
          <View style={styles.sortButtons}>
            <TouchableOpacity
              style={[styles.sortButton, sortBy === 'quantity' && styles.sortButtonActive]}
              onPress={() => setSortBy('quantity')}
            >
              <Text style={[styles.sortButtonText, sortBy === 'quantity' && styles.sortButtonTextActive]}>
                📦 จำนวนที่ขาย
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.sortButton, sortBy === 'revenue' && styles.sortButtonActive]}
              onPress={() => setSortBy('revenue')}
            >
              <Text style={[styles.sortButtonText, sortBy === 'revenue' && styles.sortButtonTextActive]}>
                💰 รายได้
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Summary Card */}
        <View style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>📈 สรุปยอดขาย</Text>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>สินค้าทั้งหมด:</Text>
            <Text style={styles.summaryValue}>{products.length} รายการ</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>ยอดขายรวม:</Text>
            <Text style={styles.summaryValue}>
              ฿{formatNumber(products.reduce((sum, product) => sum + product.total_revenue, 0))}
            </Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>จำนวนรวมที่ขาย:</Text>
            <Text style={styles.summaryValue}>
              {products.reduce((sum, product) => sum + product.total_quantity_sold, 0).toLocaleString()} ชิ้น
            </Text>
          </View>
        </View>

        {/* Products List */}
        <View style={styles.productsContainer}>
          <Text style={styles.sectionTitle}>🏆 อันดับสินค้าขายดี</Text>
          
          {products.length > 0 ? (
            products.map((product, index) => {
              const rank = index + 1;
              return (
                <View key={product.product_id} style={styles.productCard}>
                  {/* Rank Badge */}
                  <View style={[styles.rankBadge, { backgroundColor: getRankColor(rank) }]}>
                    <Text style={styles.rankText}>{getRankEmoji(rank)}</Text>
                  </View>

                  {/* Product Image */}
                  <View style={styles.productImageContainer}>
                    {product.image && product.image !== 'null' && product.image !== '' ? (
                      <Image 
                        source={{ uri: product.image }} 
                        style={styles.productImage}
                        resizeMode="cover"
                      />
                    ) : (
                      <View style={[styles.productImage, styles.placeholderImage]}>
                        <Text style={styles.placeholderText}>📦</Text>
                      </View>
                    )}
                  </View>

                  {/* Product Info */}
                  <View style={styles.productInfo}>
                    <Text style={styles.productName}>{product.name}</Text>
                    <Text style={styles.productBrand}>🏷️ {product.brand}</Text>
                    
                    {/* Sales Stats */}
                    <View style={styles.salesStats}>
                      {sortBy === 'quantity' ? (
                        // แสดงเฉพาะจำนวนที่ขายและจำนวนคำสั่งซื้อ (ไม่แสดงราคา)
                        <>
                          <View style={styles.statRow}>
                            <Text style={styles.statLabel}>จำนวนที่ขาย:</Text>
                            <Text style={styles.statValue}>{product.total_quantity_sold} ชิ้น</Text>
                          </View>
                          <View style={styles.statRow}>
                            <Text style={styles.statLabel}>จำนวนคำสั่งซื้อ:</Text>
                            <Text style={styles.statValue}>{product.total_orders} ครั้ง</Text>
                          </View>
                        </>
                      ) : (
                        // แสดงรายได้ (ยอดขาย) และราคาต่อชิ้น
                        <>
                          <View style={styles.statRow}>
                            <Text style={styles.statLabel}>ยอดขาย:</Text>
                            <Text style={[styles.statValue, styles.revenueText]}>
                              ฿{formatNumber(product.total_revenue)}
                            </Text>
                          </View>
                          <View style={styles.statRow}>
                            <Text style={styles.statLabel}>ราคาต่อชิ้น:</Text>
                            <Text style={styles.statValue}>
                              ฿{formatNumber(product.price)}
                            </Text>
                          </View>
                        </>
                      )}
                    </View>
                  </View>
                </View>
              );
            })
          ) : (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>ไม่พบข้อมูลการขายสินค้า</Text>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
    </>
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
    fontSize: 16,
    color: '#EF4444',
    textAlign: 'center',
    marginBottom: 20,
  },
  retryButton: {
    backgroundColor: '#8B5CF6',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  debugText: {
    fontSize: 12,
    color: '#666',
    marginTop: 5,
    fontFamily: 'monospace',
  },
  warningContainer: {
    backgroundColor: '#FFF3CD',
    borderColor: '#FFEAA7',
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    margin: 15,
  },
  warningText: {
    color: '#856404',
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'center',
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
  sortContainer: {
    backgroundColor: '#fff',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },
  sortLabel: {
    fontSize: 14,
    color: '#666',
    marginBottom: 10,
    fontWeight: '500',
  },
  sortButtons: {
    flexDirection: 'row',
    gap: 10,
  },
  sortButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 15,
    borderRadius: 8,
    backgroundColor: '#f8f9fa',
    borderWidth: 1,
    borderColor: '#e9ecef',
    alignItems: 'center',
  },
  sortButtonActive: {
    backgroundColor: '#8B5CF6',
    borderColor: '#8B5CF6',
  },
  sortButtonText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  sortButtonTextActive: {
    color: '#fff',
    fontWeight: '600',
  },
  summaryCard: {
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
  summaryTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 15,
    textAlign: 'center',
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  summaryLabel: {
    fontSize: 16,
    color: '#666',
    fontWeight: '500',
  },
  summaryValue: {
    fontSize: 16,
    color: '#333',
    fontWeight: '600',
  },
  productsContainer: {
    paddingHorizontal: 15,
    paddingBottom: 20,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#333',
    marginBottom: 15,
    textAlign: 'center',
  },
  productCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 15,
    marginBottom: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    flexDirection: 'row',
    alignItems: 'center',
  },
  rankBadge: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },
  rankText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
  },
  productImageContainer: {
    marginRight: 15,
  },
  productImage: {
    width: 60,
    height: 60,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  placeholderImage: {
    backgroundColor: '#f8f9fa',
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderText: {
    fontSize: 20,
    color: '#999',
  },
  productInfo: {
    flex: 1,
  },
  productName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  productBrand: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  salesStats: {
    marginTop: 5,
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 14,
    color: '#666',
  },
  statValue: {
    fontSize: 14,
    color: '#333',
    fontWeight: '600',
  },
  revenueText: {
    color: '#10b981',
    fontWeight: '700',
  },
  emptyContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 40,
    alignItems: 'center',
    marginBottom: 15,
  },
  emptyText: {
    fontSize: 16,
    color: '#999',
    textAlign: 'center',
  },
});

export default BestSellingProductsScreen;
