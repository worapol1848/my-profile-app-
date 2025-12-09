import React, { useState, useEffect } from 'react';
import {
  SafeAreaView,
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Alert,
  TextInput,
  ScrollView,
  Modal,
} from 'react-native';
import { useRouter, useFocusEffect, useLocalSearchParams, Stack } from 'expo-router';
import { useCallback } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

export default function UserProfileScreen() {
  const router = useRouter();
  const { success } = useLocalSearchParams();
  const { user, logout, token, updateUser } = useAuth();
  
  // Debug user data
  console.log('🔍 UserProfileScreen - user data:', user);
  console.log('🔍 UserProfileScreen - token:', token ? 'Present' : 'Missing');
  const [isEditing, setIsEditing] = useState(false);
  const [address, setAddress] = useState(user?.address || '');
  const [userAddress, setUserAddress] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);

  // Function to close success modal and clear URL parameter
  const closeSuccessModal = () => {
    setShowSuccessModal(false);
    router.replace('/user/UserProfileScreen');
  };

  // Function to handle back button
  const handleBack = () => {
    // ตรวจสอบว่าสามารถย้อนกลับได้หรือไม่
    // ถ้าสามารถย้อนกลับได้ ให้ย้อนกลับตามปกติ
    // ถ้าย้อนกลับไม่ได้ หรือ navigation stack ไม่ถูกต้อง ให้ไปหน้า home แทน
    try {
      if (router.canGoBack()) {
        router.back();
      } else {
        // ถ้าย้อนกลับไม่ได้ ให้ไปหน้า home แทน
        router.push('/user/homeuser');
      }
    } catch (error) {
      // ถ้ามี error ให้ไปหน้า home แทน
      console.error('Error going back:', error);
      router.push('/user/homeuser');
    }
  };

  // Update address when user changes
  useEffect(() => {
    setAddress(user?.address || '');
  }, [user?.address]);

  // Check for success parameter and show modal
  useEffect(() => {
    if (success === 'address_updated') {
      setShowSuccessModal(true);
    }
  }, [success]);

  // ดึงข้อมูลที่อยู่จากฐานข้อมูล
  const fetchUserAddress = async () => {
    if (!user?.user_id || !token) return;
    
    try {
      console.log('🔍 Fetching user address for user_id:', user.user_id);
      // ดึงจากตาราง user_addresses
      const addressesResponse = await fetch(`http://nindam.sytes.net:5001/api/addresses/user/${user.user_id}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      console.log('🔍 Address response status:', addressesResponse.status);
      if (addressesResponse.ok) {
        const addressesData = await addressesResponse.json();
        console.log('🔍 Address data received:', addressesData);
        
        if (addressesData.addresses && addressesData.addresses.length > 0) {
          // ใช้ที่อยู่แรกที่เป็น default หรือที่อยู่แรก
          const defaultAddress = addressesData.addresses.find((addr: any) => addr.is_default === 1) || addressesData.addresses[0];
          console.log('🔍 Setting user address:', defaultAddress);
          setUserAddress(defaultAddress);
          return;
        }
      }
      
      console.log('🔍 No address found, setting to null');
      setUserAddress(null);
    } catch (error) {
      console.error('🔍 Error fetching address:', error);
      setUserAddress(null);
    }
  };

  // เรียกดึงข้อมูลที่อยู่เมื่อ component mount
  useEffect(() => {
    if (user?.user_id && token) {
      fetchUserAddress();
    }
  }, [user?.user_id, token]);

  // เรียกดึงข้อมูลที่อยู่เมื่อ focus หน้า
  useFocusEffect(
    useCallback(() => {
      if (user?.user_id && token) {
        fetchUserAddress();
      }
    }, [user?.user_id, token])
  );


  const handleLogout = () => {
    console.log('🚪 UserProfileScreen logout function called');
    Alert.alert('ออกจากระบบ', 'คุณต้องการออกจากระบบหรือไม่?', [
      { text: 'ยกเลิก', style: 'cancel' },
      {
        text: 'ออกจากระบบ',
        style: 'destructive',
        onPress: async () => {
          try {
            console.log('🚪 UserProfileScreen logout button pressed');
            await logout();
            console.log('🚪 UserProfileScreen logout successful, navigating to login...');
            
            // Clear navigation stack and go to login
            router.dismissAll();
            router.replace('/LoginScreen');
            
            // Force navigation after a short delay
            setTimeout(() => {
              router.push('/LoginScreen');
            }, 200);
          } catch (error) {
            console.error('🚪 UserProfileScreen logout error:', error);
            Alert.alert('ข้อผิดพลาด', 'ไม่สามารถออกจากระบบได้');
          }
        },
      },
    ]);
  };

  const handleSaveAddress = async () => {
    try {
      console.log('💾 Saving address:', address);
      
      const response = await fetch('http://nindam.sytes.net:5001/api/user/address', {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ address }),
      });

      const data = await response.json();
      
      if (response.ok) {
        Alert.alert('สำเร็จ', 'บันทึกที่อยู่เรียบร้อยแล้ว');
        setIsEditing(false);
        // Update user context with new address
        if (updateUser && user) {
          updateUser({ ...user, address: address });
        }
      } else {
        throw new Error(data.error || 'Failed to save address');
      }
    } catch (error: any) {
      console.error('💾 Save address error:', error);
      Alert.alert('ข้อผิดพลาด', error.message || 'ไม่สามารถบันทึกที่อยู่ได้');
    }
  };

  const handleChangePassword = async () => {
    if (!newPassword || !confirmPassword) {
      Alert.alert('ข้อผิดพลาด', 'กรุณากรอกรหัสผ่านให้ครบถ้วน');
      return;
    }

    if (newPassword.length < 6) {
      Alert.alert('ข้อผิดพลาด', 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร');
      return;
    }

    if (newPassword !== confirmPassword) {
      Alert.alert('ข้อผิดพลาด', 'รหัสผ่านไม่ตรงกัน');
      return;
    }

    try {
      setIsChangingPassword(true);
      console.log('🔒 Changing password for user...');
      
      const response = await fetch('http://nindam.sytes.net:5001/api/user/change-password', {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ newPassword }),
      });

      const data = await response.json();
      console.log('🔒 Response status:', response.status);
      console.log('🔒 Response data:', data);
      
      if (data.success) {
        Alert.alert('สำเร็จ', 'เปลี่ยนรหัสผ่านเรียบร้อยแล้ว');
        setShowPasswordModal(false);
        setNewPassword('');
        setConfirmPassword('');
      } else {
        Alert.alert('ข้อผิดพลาด', data.error || 'ไม่สามารถเปลี่ยนรหัสผ่านได้');
      }
    } catch (error) {
      console.error('🔒 Password change error:', error);
      Alert.alert('ข้อผิดพลาด', 'เกิดข้อผิดพลาดในการเปลี่ยนรหัสผ่าน');
    } finally {
      setIsChangingPassword(false);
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
        <LinearGradient
          colors={['#FAFAFA', '#E1EAEE']}
          style={styles.gradient}
          start={{ x: 0.187, y: 0.378 }}
          end={{ x: 0.9, y: 0.9 }}
        >
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerTop}>
              <TouchableOpacity onPress={handleBack} style={styles.backButton}>
                <Ionicons name="arrow-back" size={24} color="#2C3E50" />
              </TouchableOpacity>
              <Text style={styles.headerTitle}>โปรไฟล์ User</Text>
              <View style={styles.headerSpacer} />
            </View>
          </View>

          {/* Profile Content */}
          <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Profile Card */}
        <View style={styles.profileCard}>
          <View style={styles.avatarContainer}>
            <Ionicons name="person" size={48} color="#8B5CF6" />
          </View>
          
          <Text style={styles.username}>{user?.username}</Text>
          <Text style={styles.email}>{user?.email}</Text>
          
          <View style={[
            styles.roleBadge,
            user?.role === 'admin' ? styles.adminBadge : styles.userBadge
          ]}>
            <Text style={styles.roleText}>
              {user?.role === 'admin' ? 'ผู้ดูแลระบบ' : 'ผู้ใช้งาน'}
            </Text>
          </View>
        </View>

        {/* User Info */}
        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>ข้อมูลผู้ใช้</Text>
          
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>ชื่อผู้ใช้:</Text>
            <Text style={styles.infoValue}>{user?.username || '-'}</Text>
          </View>
          
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>อีเมล:</Text>
            <Text style={styles.infoValue}>{user?.email || '-'}</Text>
          </View>
          
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>สิทธิ์:</Text>
            <Text style={styles.infoValue}>
              {user?.role === 'admin' ? 'ผู้ดูแลระบบ' : 'ผู้ใช้งาน'}
            </Text>
          </View>
          
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>รหัสผู้ใช้:</Text>
            <Text style={styles.infoValue}>#{user?.user_id || '-'}</Text>
          </View>
        </View>

        {/* Address Section */}
        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>ที่อยู่จัดส่ง</Text>
          
          {isEditing ? (
            <View>
              <TextInput
                style={styles.addressInput}
                placeholder="กรอกที่อยู่จัดส่ง"
                placeholderTextColor="#999"
                value={address}
                onChangeText={setAddress}
                multiline
                numberOfLines={4}
              />
              <View style={styles.addressActions}>
                <TouchableOpacity 
                  style={styles.cancelButton}
                  onPress={() => {
                    setAddress(user?.address || '');
                    setIsEditing(false);
                  }}
                >
                  <Text style={styles.cancelButtonText}>ยกเลิก</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={styles.saveButton}
                  onPress={handleSaveAddress}
                >
                  <Text style={styles.saveButtonText}>บันทึก</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View>
              {userAddress ? (
                <View style={styles.addressCard}>
                  <View style={styles.addressHeader}>
                    <Text style={styles.addressName}>{userAddress.full_name}</Text>
                  </View>
                  <View style={styles.addressInfoRow}>
                    <Ionicons name="call-outline" size={18} color="#E53935" style={styles.addressIcon} />
                    <Text style={styles.addressPhone}>{userAddress.phone_number}</Text>
                  </View>
                  <View style={styles.addressDetails}>
                    <View style={styles.addressInfoRow}>
                      <Ionicons name="location-outline" size={18} color="#E53935" style={styles.addressIcon} />
                      <Text style={styles.addressLine}>
                        {userAddress.house_number} {userAddress.address_line}
                      </Text>
                    </View>
                    <View style={styles.addressInfoRow}>
                      <Ionicons name="home-outline" size={18} color="#10b981" style={styles.addressIcon} />
                      <Text style={styles.addressLocation}>
                        {userAddress.subdistrict} {userAddress.district} {userAddress.province} {userAddress.postal_code}
                      </Text>
                    </View>
                  </View>
                </View>
              ) : (
                <View style={styles.emptyAddressCard}>
                  <Ionicons name="location-outline" size={32} color="#708090" />
                  <Text style={styles.emptyAddressText}>ยังไม่ได้ตั้งค่าที่อยู่</Text>
                </View>
              )}
              <TouchableOpacity 
                style={styles.editButton}
                onPress={() => router.push('/user/AddressFormScreen?source=profile')}
              >
                <Ionicons name="create-outline" size={18} color="#fff" style={styles.editButtonIcon} />
                <Text style={styles.editButtonText}>แก้ไขที่อยู่</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Actions */}
        <View style={styles.actionsCard}>
          <Text style={styles.actionsTitle}>การดำเนินการ</Text>
          
          <TouchableOpacity style={styles.actionButton}>
            <Ionicons name="settings-outline" size={22} color="#E1EAEE" style={styles.actionIcon} />
            <Text style={styles.actionText}>ตั้งค่า</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.actionButton}
            onPress={() => setShowPasswordModal(true)}
          >
            <Ionicons name="lock-closed-outline" size={22} color="#E1EAEE" style={styles.actionIcon} />
            <Text style={styles.actionText}>เปลี่ยนรหัสผ่าน</Text>
          </TouchableOpacity>
          
        </View>

        {/* Password Change Modal */}
        <Modal
          visible={showPasswordModal}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setShowPasswordModal(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContainer}>
              <View style={styles.modalHeader}>
                <View style={styles.modalTitleContainer}>
                  <Ionicons name="lock-closed-outline" size={24} color="#2C3E50" style={styles.modalTitleIcon} />
                  <Text style={styles.modalTitle}>เปลี่ยนรหัสผ่าน</Text>
                </View>
                <TouchableOpacity 
                  onPress={() => setShowPasswordModal(false)}
                  style={styles.closeButton}
                >
                  <Ionicons name="close" size={24} color="#666" />
                </TouchableOpacity>
              </View>
              
              <View style={styles.modalContent}>
                <Text style={styles.inputLabel}>รหัสผ่านใหม่</Text>
                <TextInput
                  style={styles.modalInput}
                  placeholder="กรอกรหัสผ่านใหม่"
                  placeholderTextColor="#999"
                  value={newPassword}
                  onChangeText={setNewPassword}
                  secureTextEntry={true}
                  autoCapitalize="none"
                />
                
                <Text style={styles.inputLabel}>ยืนยันรหัสผ่าน</Text>
                <TextInput
                  style={styles.modalInput}
                  placeholder="กรอกรหัสผ่านอีกครั้ง"
                  placeholderTextColor="#999"
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  secureTextEntry={true}
                  autoCapitalize="none"
                />
                
                <Text style={styles.passwordHint}>
                  รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร
                </Text>
              </View>
              
              <View style={styles.modalActions}>
                <TouchableOpacity 
                  style={styles.cancelModalButton}
                  onPress={() => {
                    setShowPasswordModal(false);
                    setNewPassword('');
                    setConfirmPassword('');
                  }}
                >
                  <Text style={styles.cancelModalButtonText}>ยกเลิก</Text>
                </TouchableOpacity>
                
                <TouchableOpacity 
                  style={[styles.confirmModalButton, isChangingPassword && styles.disabledButton]}
                  onPress={handleChangePassword}
                  disabled={isChangingPassword}
                >
                  <Text style={styles.confirmModalButtonText}>
                    {isChangingPassword ? 'กำลังเปลี่ยน...' : 'เปลี่ยนรหัสผ่าน'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Success Modal */}
        <Modal
          visible={showSuccessModal}
          transparent={true}
          animationType="fade"
          onRequestClose={closeSuccessModal}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.successModalContainer}>
              <View style={styles.successModalContent}>
                <Ionicons name="checkmark-circle" size={64} color="#10b981" />
                <Text style={styles.successTitle}>สำเร็จ!</Text>
                <Text style={styles.successMessage}>แก้ไขที่อยู่สำเร็จ</Text>
                <TouchableOpacity 
                  style={styles.successButton}
                  onPress={closeSuccessModal}
                >
                  <Text style={styles.successButtonText}>ตกลง</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Logout Button */}
        <TouchableOpacity 
          style={styles.logoutButton} 
          onPress={async () => {
            console.log('🚪 UserProfileScreen: Logout button pressed directly');
            try {
              console.log('🚪 UserProfileScreen: Calling logout directly...');
              await logout();
              console.log('🚪 UserProfileScreen: Logout successful, navigating...');
              router.replace('/LoginScreen');
            } catch (error) {
              console.error('🚪 UserProfileScreen: Direct logout error:', error);
              Alert.alert('ข้อผิดพลาด', 'ไม่สามารถออกจากระบบได้');
            }
          }}
          activeOpacity={0.7}
        >
          <Ionicons name="log-out-outline" size={20} color="#fff" style={styles.logoutIcon} />
          <Text style={styles.logoutText}>ออกจากระบบ</Text>
          </TouchableOpacity>
        </ScrollView>
        </LinearGradient>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#E1EAEE',
  },
  gradient: {
    flex: 1,
  },
  header: {
    paddingTop: 50,
    paddingBottom: 20,
    paddingHorizontal: 20,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#2C3E50',
    flex: 1,
    textAlign: 'center',
  },
  headerSpacer: {
    width: 40,
  },
  content: {
    flex: 1,
    padding: 20,
  },
  profileCard: {
    backgroundColor: '#5A5C6A',
    borderRadius: 20,
    padding: 25,
    alignItems: 'center',
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
  },
  avatarContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#E1EAEE',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  avatar: {
    fontSize: 40,
  },
  username: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#E1EAEE',
    marginBottom: 8,
  },
  email: {
    fontSize: 16,
    color: '#E1EAEE',
    marginBottom: 20,
    opacity: 0.9,
  },
  roleBadge: {
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 25,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  adminBadge: {
    backgroundColor: '#ffa500',
  },
  userBadge: {
    backgroundColor: '#8B5CF6',
  },
  roleText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  infoCard: {
    backgroundColor: '#5A5C6A',
    borderRadius: 20,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
  },
  infoTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#E1EAEE',
    marginBottom: 20,
    textShadowColor: '#202D3A',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#6B7280',
  },
  infoLabel: {
    fontSize: 16,
    color: '#E1EAEE',
    fontWeight: '500',
    opacity: 0.9,
  },
  infoValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#E1EAEE',
  },
  actionsCard: {
    backgroundColor: '#5A5C6A',
    borderRadius: 20,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
  },
  actionsTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#E1EAEE',
    marginBottom: 20,
    textShadowColor: '#202D3A',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#6B7280',
  },
  actionIcon: {
    marginRight: 15,
  },
  addressInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  addressIcon: {
    marginRight: 8,
  },
  editButtonIcon: {
    marginRight: 8,
  },
  modalTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  modalTitleIcon: {
    marginRight: 10,
  },
  logoutIcon: {
    marginRight: 10,
  },
  actionText: {
    fontSize: 16,
    color: '#E1EAEE',
    fontWeight: '500',
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E53935',
    borderRadius: 20,
    padding: 18,
    marginTop: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
  },
  logoutIcon: {
    fontSize: 20,
    marginRight: 10,
  },
  logoutText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  debugText: {
    fontSize: 12,
    color: '#666',
    fontFamily: 'monospace',
    marginTop: 5,
  },
  addressInput: {
    backgroundColor: '#f8f8f8',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    color: '#333',
    borderWidth: 1,
    borderColor: '#e9ecef',
    textAlignVertical: 'top',
    marginBottom: 15,
  },
  addressCard: {
    backgroundColor: '#6B7280',
    borderRadius: 15,
    padding: 18,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: '#4B5563',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  addressHeader: {
    marginBottom: 10,
  },
  addressName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#E1EAEE',
  },
  addressPhone: {
    fontSize: 15,
    color: '#E1EAEE',
    opacity: 0.9,
  },
  addressDetails: {
    gap: 10,
  },
  addressLine: {
    fontSize: 15,
    color: '#E1EAEE',
    lineHeight: 22,
  },
  addressLocation: {
    fontSize: 15,
    color: '#E1EAEE',
    lineHeight: 22,
  },
  emptyAddressCard: {
    backgroundColor: '#6B7280',
    borderRadius: 15,
    padding: 25,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: '#4B5563',
    borderStyle: 'dashed',
    alignItems: 'center',
  },
  emptyAddressText: {
    fontSize: 15,
    color: '#E1EAEE',
    fontStyle: 'italic',
    opacity: 0.8,
  },
  addressActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  editButton: {
    backgroundColor: '#8B5CF6',
    borderRadius: 15,
    padding: 15,
    alignItems: 'center',
    marginBottom: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  editButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  cancelButton: {
    flex: 1,
    backgroundColor: '#6c757d',
    borderRadius: 8,
    padding: 10,
    alignItems: 'center',
  },
  cancelButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  saveButton: {
    flex: 1,
    backgroundColor: '#28a745',
    borderRadius: 8,
    padding: 10,
    alignItems: 'center',
  },
  saveButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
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
    backgroundColor: 'white',
    borderRadius: 16,
    width: '100%',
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
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  closeButton: {
    width: 30,
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 15,
    backgroundColor: '#f8f9fa',
  },
  closeButtonText: {
    fontSize: 16,
    color: '#666',
    fontWeight: 'bold',
  },
  modalContent: {
    padding: 20,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
    marginTop: 15,
  },
  modalInput: {
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    paddingHorizontal: 15,
    paddingVertical: 12,
    fontSize: 16,
    color: '#333',
    borderWidth: 1,
    borderColor: '#e9ecef',
    marginBottom: 5,
  },
  passwordHint: {
    fontSize: 12,
    color: '#666',
    fontStyle: 'italic',
    marginTop: 5,
  },
  modalActions: {
    flexDirection: 'row',
    padding: 20,
    gap: 10,
  },
  cancelModalButton: {
    flex: 1,
    backgroundColor: '#6c757d',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
  },
  cancelModalButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  confirmModalButton: {
    flex: 1,
    backgroundColor: '#8B5CF6',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
  },
  confirmModalButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  disabledButton: {
    backgroundColor: '#cccccc',
  },
  // Success Modal styles
  successModalContainer: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 0,
    width: '80%',
    maxWidth: 350,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 8,
  },
  successModalContent: {
    padding: 30,
    alignItems: 'center',
  },
  successIcon: {
    fontSize: 48,
    marginBottom: 15,
  },
  successTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#10b981',
    marginBottom: 10,
  },
  successMessage: {
    fontSize: 16,
    color: '#333',
    textAlign: 'center',
    marginBottom: 25,
    lineHeight: 22,
  },
  successButton: {
    backgroundColor: '#10b981',
    paddingHorizontal: 30,
    paddingVertical: 12,
    borderRadius: 8,
    minWidth: 120,
    alignItems: 'center',
  },
  successButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
