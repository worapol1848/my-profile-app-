import React from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ScrollView,
  Alert,
  StatusBar,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { Ionicons } from '@expo/vector-icons';

const UserBrandCategoriesScreen = () => {
  const router = useRouter();
  const { user, logout } = useAuth();

  const brands = [
    { id: 'nike', name: 'Nike' },
    { id: 'adidas', name: 'Adidas' },
    { id: 'puma', name: 'Puma' },
    { id: 'new-balance', name: 'New Balance' },
    { id: 'asics', name: 'Asics' },
    { id: 'crocs', name: 'Crocs' },
    { id: 'vans', name: 'Vans' },
    { id: 'converse', name: 'Converse' },
  ];

  const handleBrandPress = (brandId: string, brandName: string) => {
    console.log('Brand pressed:', brandId, brandName);
    router.push(`/user/UserBrandProductsScreen?brandId=${brandId}&brandName=${brandName}`);
  };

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
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="white" translucent={false} />
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <Ionicons name="arrow-back" size={24} color="#8B5CF6" />
          </TouchableOpacity>
          <View style={styles.titleContainer}>
            {user && (
              <View style={styles.userBadgeContainer}>
                <View style={styles.userBadge}>
                  <Text style={styles.userBadgeIcon}>👤</Text>
                  <Text style={styles.userBadgeText}>
                    {user.username}
                  </Text>
                  <View style={styles.roleBadge}>
                    <Text style={styles.roleBadgeText}>
                      USER
                    </Text>
                  </View>
                </View>
              </View>
            )}
            <Text style={styles.headerTitle}>หมวดหมู่แบรนด์</Text>
          </View>
        </View>
        <View style={styles.headerRight}>
          <TouchableOpacity 
            style={styles.logoutButton} 
            onPress={handleLogout}
          >
            <Text style={styles.logoutButtonText}>ออกจากระบบ</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Brand Categories */}
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.brandsContainer}>
          {brands.map((brand, index) => (
            <TouchableOpacity
              key={brand.id}
              style={styles.brandCard}
              onPress={() => handleBrandPress(brand.id, brand.name)}
            >
              <Text style={styles.brandName}>{brand.name}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f8f8',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  backButton: {
    marginRight: 15,
    padding: 5,
  },
  titleContainer: {
    flex: 1,
  },
  userBadgeContainer: {
    marginBottom: 5,
  },
  userBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFB800',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    alignSelf: 'flex-start',
  },
  userBadgeIcon: {
    fontSize: 16,
    marginRight: 6,
  },
  userBadgeText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginRight: 8,
  },
  roleBadge: {
    backgroundColor: '#FFB800',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#333',
  },
  roleBadgeText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#333',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#8B5CF6',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logoutButton: {
    backgroundColor: '#F44336',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
  },
  logoutButtonText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  brandsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  brandCard: {
    backgroundColor: '#8B5CF6', // Purple background
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginBottom: 10,
    width: '48%', // 2 columns
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 5,
  },
  brandName: {
    fontSize: 14, // Adjusted font size
    fontWeight: '600', // Adjusted font weight
    color: 'white', // White text
    textAlign: 'center',
  },
});

export default UserBrandCategoriesScreen;
