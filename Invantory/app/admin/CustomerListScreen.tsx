import React, { useState, useEffect, useCallback } from 'react';
import {
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useRouter, useFocusEffect, Stack } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

// API Configuration
import { API_CONFIG } from '../../constants/api';
const API_BASE_URL = API_CONFIG.API_URL;

interface Customer {
  user_id: number;
  username: string;
  email: string;
  created_at: string;
  total_orders: number;
  total_spent: number;
}

const CustomerListScreen = () => {
  const router = useRouter();
  const { user, token, logout, isAdmin } = useAuth();
  
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Check if user is logged in and is admin
  useEffect(() => {
    if (!user || !token) {
      Alert.alert('กรุณาเข้าสู่ระบบ', 'คุณต้องเข้าสู่ระบบก่อนใช้งาน', [
        {
          text: 'OK',
          onPress: () => router.replace('/LoginScreen'),
        },
      ]);
    } else if (!isAdmin()) {
      Alert.alert('ไม่มีสิทธิ์', 'เฉพาะ Admin เท่านั้นที่สามารถเข้าถึงหน้านี้ได้', [
        {
          text: 'OK',
          onPress: () => router.back(),
        },
      ]);
    } else {
      fetchCustomers();
    }
  }, [user, token]);

  // Force refresh customers when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      console.log('🔄 CustomerListScreen focused, refreshing data...');
      fetchCustomers();
    }, [token])
  );

  const fetchCustomers = async () => {
    try {
      setLoading(true);
      setError(null);
      
      // ตรวจสอบ URL ที่จะเรียก
      const url = `${API_BASE_URL}/admin/customers`;
      console.log('🔄 [Admin] Fetching customers from URL:', url);
      console.log('🔄 [Admin] API_BASE_URL:', API_BASE_URL);
      
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });
      
      console.log('🔄 [Admin] Customers response status:', response.status);
      console.log('🔄 [Admin] Response URL:', response.url);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('🔄 [Admin] Error response:', errorText);
        
        if (response.status === 401) {
          const errorData = JSON.parse(errorText);
          if (errorData.expired) {
            Alert.alert('Token หมดอายุ', 'กรุณาเข้าสู่ระบบใหม่', [
              {
                text: 'OK',
                onPress: async () => {
                  await logout();
                  router.replace('/LoginScreen');
                },
              },
            ]);
            return;
          }
        }
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      const data = await response.json();
      console.log('🔄 [Admin] Response data:', data);
      
      if (data.success && Array.isArray(data.customers)) {
        setCustomers(data.customers);
        console.log(`🔄 [Admin] Loaded ${data.customers.length} customers`);
      } else {
        throw new Error('Invalid data format received');
      }
      
    } catch (err: any) {
      console.error('🔄 [Admin] Fetch customers error:', err);
      setError(err.message || 'Failed to load customers');
      Alert.alert('Error', 'Failed to load customers: ' + (err.message || 'Unknown error'));
    } finally {
      setLoading(false);
    }
  };

  // Filter customers based on search query
  const filteredCustomers = customers.filter(customer => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase();
    return (
      customer.username.toLowerCase().includes(query) ||
      customer.email.toLowerCase().includes(query) ||
      customer.total_orders.toString().includes(query) ||
      customer.total_spent.toString().includes(query)
    );
  });

  const handleLogout = async () => {
    try {
      await logout();
      router.replace('/LoginScreen');
    } catch (error) {
      console.error('Logout error:', error);
      Alert.alert('ข้อผิดพลาด', 'ไม่สามารถออกจากระบบได้');
    }
  };

  return (
    <>
      <Stack.Screen 
        options={{
          headerShown: false,
        }}
      />
      <SafeAreaView style={styles.container}>
        {/* Header */}
        <LinearGradient
          colors={['#3A3E58', '#777F94']}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={styles.header}
        >
          <View style={styles.headerContent}>
            <TouchableOpacity 
              style={styles.backButton} 
              onPress={() => router.back()}
            >
              <Ionicons name="arrow-back" size={24} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>รายชื่อลูกค้า</Text>
            <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
              <Ionicons name="log-out-outline" size={24} color="#fff" />
            </TouchableOpacity>
          </View>
        </LinearGradient>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={20} color="#999" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="ค้นหาลูกค้า..."
            placeholderTextColor="#999"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} style={styles.clearButton}>
              <Ionicons name="close-circle" size={20} color="#999" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Customers List */}
      <ScrollView style={styles.customersList} showsVerticalScrollIndicator={false}>
        {loading && (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color="#8B5CF6" />
            <Text style={styles.loadingText}>Loading customers...</Text>
          </View>
        )}

        {error && !loading && (
          <View style={styles.centerContainer}>
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity style={styles.retryButton} onPress={fetchCustomers}>
              <Text style={styles.retryButtonText}>Retry</Text>
            </TouchableOpacity>
          </View>
        )}

        {!loading && !error && filteredCustomers.length === 0 && (
          <View style={styles.centerContainer}>
            <Ionicons name="people-outline" size={64} color="#ccc" />
            <Text style={styles.emptyText}>
              {searchQuery ? `ไม่พบลูกค้า "${searchQuery}"` : 'ไม่มีลูกค้า'}
            </Text>
            {searchQuery && (
              <TouchableOpacity 
                style={styles.clearSearchButton} 
                onPress={() => setSearchQuery('')}
              >
                <Text style={styles.clearSearchText}>ล้างการค้นหา</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {!loading && !error && filteredCustomers.length > 0 && (
          <View style={styles.customersContainer}>
            {filteredCustomers.map((customer) => {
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
              
              return (
                <View
                  key={customer.user_id}
                  style={styles.customerCard}
                >
                  <View style={styles.customerHeader}>
                    <View style={styles.customerAvatar}>
                      <Ionicons name="person" size={32} color="#8B5CF6" />
                    </View>
                    <View style={styles.customerInfo}>
                      <Text style={styles.customerName}>{customer.username}</Text>
                      <Text style={styles.customerEmail}>{customer.email}</Text>
                      <Text style={styles.customerMemberDate}>
                        สมัครสมาชิกตั้งแต่: {formatDate(customer.created_at)}
                      </Text>
                    </View>
                  </View>
                  
                  <View style={styles.customerStats}>
                    <View style={styles.statCard}>
                      <Ionicons name="receipt-outline" size={32} color="#2196F3" />
                      <Text style={styles.statNumber}>{customer.total_orders}</Text>
                      <Text style={styles.statLabel}>คำสั่งซื้อ</Text>
                    </View>
                    <View style={styles.statCard}>
                      <Ionicons name="cash-outline" size={32} color="#4CAF50" />
                      <Text style={styles.statNumber}>
                        ฿{parseFloat(customer.total_spent.toString()).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </Text>
                      <Text style={styles.statLabel}>ใช้จ่ายรวม</Text>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f8f8',
  },
  header: {
    paddingTop: 50,
    paddingBottom: 15,
    paddingHorizontal: 20,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    flex: 1,
    textAlign: 'center',
  },
  logoutButton: {
    padding: 8,
  },
  searchContainer: {
    padding: 15,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f8f8',
    borderRadius: 8,
    paddingHorizontal: 15,
    paddingVertical: 10,
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#333',
  },
  clearButton: {
    padding: 4,
  },
  customersList: {
    flex: 1,
    padding: 15,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#666',
  },
  errorText: {
    fontSize: 16,
    color: '#F44336',
    textAlign: 'center',
    marginBottom: 20,
  },
  retryButton: {
    backgroundColor: '#8B5CF6',
    paddingHorizontal: 30,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  emptyText: {
    fontSize: 16,
    color: '#999',
    marginTop: 15,
    textAlign: 'center',
  },
  clearSearchButton: {
    marginTop: 20,
    backgroundColor: '#8B5CF6',
    paddingHorizontal: 25,
    paddingVertical: 10,
    borderRadius: 8,
  },
  clearSearchText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  customersContainer: {
    gap: 15,
  },
  customerCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  customerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
  },
  customerAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  customerInfo: {
    flex: 1,
  },
  customerName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  customerEmail: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  customerMemberDate: {
    fontSize: 12,
    color: '#999',
  },
  customerStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  statCard: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 8,
  },
  statLabel: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
});

export default CustomerListScreen;

