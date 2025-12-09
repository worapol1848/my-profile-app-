import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Alert, Image } from 'react-native';
import { useRouter, Stack, useFocusEffect } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

const AdminDashboard = () => {
  const router = useRouter();
  const { user, logout, token } = useAuth();
  
  // Statistics state
  const [stats, setStats] = useState({
    totalProducts: 0,
    totalOrders: 0,
    totalCustomers: 0,
    totalRevenue: 0,
  });

  // Best selling products state
  const [bestSellingProducts, setBestSellingProducts] = useState([]);

  const API_BASE_URL = 'http://nindam.sytes.net:5001';

  useEffect(() => {
    // ตรวจสอบว่าเป็น admin หรือไม่
    if (user && user.role !== 'admin') {
      Alert.alert('⚠️ ไม่มีสิทธิ์', 'คุณไม่มีสิทธิ์เข้าถึงหน้านี้');
      router.replace('/user');
    } else {
      // ดึงข้อมูลสถิติ
      fetchStats();
      fetchBestSellingProducts();
    }
  }, [user]);

  // Refresh stats when screen is focused
  useFocusEffect(
    useCallback(() => {
      if (user && user.role === 'admin') {
        fetchStats();
        fetchBestSellingProducts();
      }
    }, [user, token])
  );

  const fetchStats = async () => {
    try {
      const headers = { 'Authorization': `Bearer ${token}` };
      
      console.log('🔍 Fetching stats with token:', token ? 'Present' : 'Missing');
      
      // ดึงจำนวนสินค้า - แสดงสินค้าทั้งหมดที่ Active (ไม่ว่าจะมี stock หรือไม่)
      console.log('🔍 Fetching products from:', `${API_BASE_URL}/api/products?includeOutOfStock=true&includeInactive=false`);
      const productsResponse = await fetch(`${API_BASE_URL}/api/products?includeOutOfStock=true&includeInactive=false`, { headers });
      console.log('🔍 Products response status:', productsResponse.status);
      const productsData = await productsResponse.json();
      console.log('🔍 Products data:', productsData);
      const totalProducts = productsData.length || 0;
      console.log('🔍 Total products count:', totalProducts);

      // ดึงจำนวนคำสั่งซื้อ
      console.log('🔍 Fetching orders from:', `${API_BASE_URL}/api/admin/orders`);
      const ordersResponse = await fetch(`${API_BASE_URL}/api/admin/orders`, { headers });
      console.log('🔍 Orders response status:', ordersResponse.status);
      const ordersData = await ordersResponse.json();
      console.log('🔍 Orders data:', ordersData);
      const totalOrders = ordersData.orders?.length || ordersData.length || 0;

      // ดึงจำนวนลูกค้า - นับจากตาราง users โดยตรง
      console.log('🔍 Fetching customers from users table');
      let totalCustomers = 0;
      
      try {
        const customersResponse = await fetch(`${API_BASE_URL}/api/users`, { headers });
        console.log('🔍 Customers response status:', customersResponse.status);
        
        if (customersResponse.ok) {
          const customersData = await customersResponse.json();
          console.log('🔍 Customers data:', customersData);
          
          // นับเฉพาะ user ที่มี role = 'user' (ไม่นับ admin)
          if (Array.isArray(customersData)) {
            totalCustomers = customersData.filter(user => user.role === 'user').length;
          } else if (customersData.users && Array.isArray(customersData.users)) {
            totalCustomers = customersData.users.filter(user => user.role === 'user').length;
          }
          
          console.log('🔍 Total customers (role=user):', totalCustomers);
        } else {
          console.log('⚠️ Failed to fetch customers, using fallback method');
          // Fallback: ใช้ข้อมูลจาก orders
          if (ordersData.orders && Array.isArray(ordersData.orders)) {
            const uniqueUserIds = new Set();
            ordersData.orders.forEach(order => {
              if (order.user_id && order.user_id !== 9) { // ไม่นับ admin (user_id = 9)
                uniqueUserIds.add(order.user_id);
              }
            });
            totalCustomers = uniqueUserIds.size;
            console.log('🔍 Fallback: Unique customers from orders:', totalCustomers);
          }
        }
        
        // Calculate total revenue from order_items ที่เชื่อมกับสินค้าใน inventory
        let totalRevenue = 0;
        
        // ลองดึงจาก endpoint ที่คำนวณจากสินค้า
        try {
          const salesResponse = await fetch(`${API_BASE_URL}/api/admin/sales/total`, { headers });
          if (salesResponse.ok) {
            const salesData = await salesResponse.json();
            totalRevenue = salesData.total_sales || 0;
            console.log('💰 Total revenue from sales endpoint:', totalRevenue);
          } else {
            // Fallback: คำนวณจาก orders
            if (ordersData.orders && Array.isArray(ordersData.orders)) {
              totalRevenue = ordersData.orders.reduce((sum, order) => sum + parseFloat(order.total_amount || 0), 0);
              console.log('💰 Total revenue from orders (fallback):', totalRevenue);
            }
          }
        } catch (salesError) {
          console.error('💰 Error fetching sales total, using orders:', salesError);
          // Fallback: คำนวณจาก orders
          if (ordersData.orders && Array.isArray(ordersData.orders)) {
            totalRevenue = ordersData.orders.reduce((sum, order) => sum + parseFloat(order.total_amount || 0), 0);
            console.log('💰 Total revenue from orders (fallback):', totalRevenue);
          }
        }

        setStats({
          totalProducts,
          totalOrders,
          totalCustomers,
          totalRevenue,
        });
      } catch (customerError) {
        console.log('⚠️ Customer counting failed, setting to 0');
        setStats({
          totalProducts,
          totalOrders,
          totalCustomers: 0,
          totalRevenue: 0,
        });
      }

      console.log('📊 Stats loaded:', { totalProducts, totalOrders });
    } catch (error) {
      console.error('❌ Error fetching stats:', error);
    }
  };

  const fetchBestSellingProducts = async () => {
    try {
      const headers = { 'Authorization': `Bearer ${token}` };
      
      console.log('🏆 Fetching best selling products...');
      
      const response = await fetch(`${API_BASE_URL}/api/admin/best-selling-products`, { headers });
      console.log('🏆 Best selling products response status:', response.status);
      
      if (response.ok) {
        const data = await response.json();
        console.log('🏆 Best selling products data:', data);
        setBestSellingProducts(data.products?.slice(0, 3) || []); // แสดงแค่ 3 อันดับแรก
      } else {
        console.log('⚠️ Failed to fetch best selling products');
      }
    } catch (error) {
      console.error('❌ Error fetching best selling products:', error);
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

  const menuItems = [
    {
      title: 'สินค้า',
      icon: 'storefront-outline',
      screen: '/admin/ProductsScreen',
      color: '#4CAF50'
    },
    {
      title: 'เพิ่มสินค้า',
      icon: 'add-circle-outline',
      screen: '/admin/CreateProductScreen',
      color: '#FF9800'
    },
    {
      title: 'จัดการคำสั่งซื้อ',
      icon: 'receipt-outline',
      screen: '/admin/OrdersScreen',
      color: '#2196F3'
    },
    {
      title: 'แจ้งเตือน',
      icon: 'notifications-outline',
      screen: '/admin/NotificationsScreen',
      color: '#E91E63'
    },
    {
      title: 'โปรไฟล์',
      icon: 'person-outline',
      screen: '/admin/AdminProfileScreen',
      color: '#9C27B0'
    }
  ];

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.container}>
      <LinearGradient
        colors={['#3A3E58', '#777F94']}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={styles.header}
      >
        <View style={styles.userBadge}>
          <View style={styles.userInfo}>
            <Ionicons name="person-circle-outline" size={32} color="#FFB800" />
            <Text style={styles.usernameText}>{user?.username}</Text>
          </View>
          <View style={styles.adminBadge}>
            <Text style={styles.adminText}>ADMIN</Text>
          </View>
        </View>
        <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
          <Ionicons name="log-out-outline" size={24} color="#fff" />
          <Text style={styles.logoutText}>ออกจากระบบ</Text>
        </TouchableOpacity>
      </LinearGradient>

      <View style={styles.scrollContainer}>
        <ScrollView 
          style={styles.content} 
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
        <View style={styles.statsContainer}>
          <Text style={styles.sectionTitle}>สถิติระบบ</Text>
          <View style={styles.statsGrid}>
            <TouchableOpacity 
              style={styles.statCard}
              onPress={() => router.push('/admin/ProductsScreen')}
            >
              <Ionicons name="cube-outline" size={40} color="#4CAF50" />
              <Text style={styles.statNumber}>{stats.totalProducts}</Text>
              <Text style={styles.statLabel}>สินค้าทั้งหมด</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={styles.statCard}
              onPress={() => router.push('/admin/OrdersScreen')}
            >
              <Ionicons name="cart-outline" size={40} color="#FF9800" />
              <Text style={styles.statNumber}>{stats.totalOrders}</Text>
              <Text style={styles.statLabel}>คำสั่งซื้อ</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={styles.statCard}
              onPress={() => router.push('/admin/CustomerListScreen')}
            >
              <Ionicons name="people-outline" size={40} color="#2196F3" />
              <Text style={styles.statNumber}>{stats.totalCustomers}</Text>
              <Text style={styles.statLabel}>ลูกค้า</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={styles.statCard}
              onPress={() => router.push('/admin/BestSellingProductsScreen')}
            >
              <Ionicons name="trending-up-outline" size={40} color="#E91E63" />
              <Text style={styles.statNumber}>฿{(stats.totalRevenue / 1000).toFixed(0)}K</Text>
              <Text style={styles.statLabel}>ยอดขายรวม</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Best Selling Products Section */}
        {bestSellingProducts.length > 0 && (
          <View style={styles.bestSellingContainer}>
            <View style={styles.bestSellingHeader}>
              <Text style={styles.sectionTitle}>🏆 สินค้าขายดีที่สุด</Text>
              <TouchableOpacity 
                style={styles.viewAllButton}
                onPress={() => router.push('/admin/BestSellingProductsScreen')}
              >
                <Text style={styles.viewAllText}>ดูทั้งหมด →</Text>
              </TouchableOpacity>
            </View>
            
            <View style={styles.bestSellingGrid}>
              {bestSellingProducts.map((product, index) => (
                <View key={product.product_id} style={styles.bestSellingCard}>
                  <View style={styles.rankBadge}>
                    <Text style={styles.rankText}>
                      {index === 0 ? '🥇' : index === 1 ? '🥈' : '🥉'}
                    </Text>
                  </View>
                  
                  <View style={styles.productImageContainer}>
                    {product.product_image && product.product_image !== 'null' && product.product_image !== '' ? (
                      <Image 
                        source={{ uri: product.product_image }} 
                        style={styles.productImage}
                        resizeMode="cover"
                      />
                    ) : (
                      <View style={[styles.productImage, styles.placeholderImage]}>
                        <Text style={styles.placeholderText}>📦</Text>
                      </View>
                    )}
                  </View>
                  
                  <View style={styles.productInfo}>
                    <Text style={styles.productName} numberOfLines={2}>{product.product_name}</Text>
                    <Text style={styles.productBrand}>{product.brand}</Text>
                    <Text style={styles.salesInfo}>ขายแล้ว {product.total_sold} ชิ้น</Text>
                    <Text style={styles.revenueInfo}>฿{product.total_revenue.toLocaleString()}</Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}

        <Text style={styles.sectionTitle}>เมนูการจัดการ</Text>
        
        <View style={styles.menuGrid}>
          {menuItems.map((item, index) => (
            <TouchableOpacity
              key={index}
              style={[styles.menuItem, { borderLeftColor: item.color }]}
              onPress={() => router.push(item.screen as any)}
            >
              <View style={[styles.iconContainer, { backgroundColor: item.color }]}>
                <Ionicons name={item.icon as any} size={32} color="#fff" />
              </View>
              <Text style={styles.menuTitle}>{item.title}</Text>
            </TouchableOpacity>
          ))}
        </View>


        </ScrollView>
      </View>
      </View>
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    paddingTop: 50,
    paddingBottom: 20,
    paddingHorizontal: 20,
    alignItems: 'center',
    borderBottomLeftRadius: 25,
    borderBottomRightRadius: 25,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 8,
  },
  userBadge: {
    backgroundColor: '#FFF8ED',
    borderRadius: 35,
    paddingHorizontal: 12,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    alignSelf: 'center',
    marginBottom: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#FFE4B5',
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 8,
  },
  usernameText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginLeft: 6,
  },
  adminBadge: {
    backgroundColor: '#FFB800',
    borderRadius: 15,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  adminText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#fff',
    letterSpacing: 0.5,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DC3545',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 25,
    alignSelf: 'center',
  },
  logoutText: {
    color: '#fff',
    marginLeft: 6,
    fontWeight: '600',
    fontSize: 14,
  },
  scrollContainer: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  content: {
    padding: 20,
    paddingTop: 0,
  },
  scrollContent: {
    paddingBottom: 50,
    maxWidth: 800,
    alignSelf: 'center',
    width: '100%',
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333333',
    marginBottom: 15,
  },
  menuGrid: {
    marginBottom: 30,
  },
  menuItem: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    marginBottom: 15,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderLeftWidth: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 4,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  iconContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },
  menuTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  statsContainer: {
    marginTop: 20,
    marginBottom: 30,
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
  },
  statCard: {
    backgroundColor: '#fff',
    padding: 15,
    borderRadius: 12,
    alignItems: 'center',
    width: '48%',
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  statNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 10,
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
    marginTop: 5,
  },
  bestSellingContainer: {
    marginBottom: 20,
  },
  bestSellingHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  viewAllButton: {
    backgroundColor: '#8B5CF6',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 15,
  },
  viewAllText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  bestSellingGrid: {
    gap: 10,
  },
  bestSellingCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 15,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    borderLeftWidth: 4,
    borderLeftColor: '#8B5CF6',
  },
  rankBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#8B5CF6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },
  rankText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
  },
  productImageContainer: {
    marginRight: 15,
  },
  productImage: {
    width: 50,
    height: 50,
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
    fontSize: 16,
    color: '#999',
  },
  productInfo: {
    flex: 1,
  },
  productName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 2,
  },
  productBrand: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  salesInfo: {
    fontSize: 12,
    color: '#10b981',
    fontWeight: '600',
  },
  revenueInfo: {
    fontSize: 14,
    color: '#8B5CF6',
    fontWeight: 'bold',
    marginTop: 2,
  },
});

export default AdminDashboard;
