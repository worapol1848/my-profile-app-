import React, { useState } from 'react';
import {
  SafeAreaView,
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Alert,
  Switch,
  Linking,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import AsyncStorage from '@react-native-async-storage/async-storage';

const AddressFormScreen = () => {
  const router = useRouter();
  const { source } = useLocalSearchParams();
  const { user, token, updateUser } = useAuth();

  console.log('🏠 AddressFormScreen loaded');
  console.log('🏠 Source parameter:', source);

  // Form fields - โหลดข้อมูลเดิมจาก user
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [houseNumber, setHouseNumber] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [province, setProvince] = useState('');
  const [district, setDistrict] = useState('');
  const [subdistrict, setSubdistrict] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [isDefault, setIsDefault] = useState(true);
  const [addressLabel, setAddressLabel] = useState('home');
  const [isSaving, setIsSaving] = useState(false);

  // โหลดข้อมูลเดิมจาก user.address
  React.useEffect(() => {
    if (user?.address) {
      console.log('📝 Loading existing address from user context:', user.address);
      parseExistingAddress(user.address);
    } else {
      // ถ้าไม่มีข้อมูลใน user context ให้โหลดจาก API
      loadAddressFromAPI();
    }
  }, [user?.address]);

  const loadAddressFromAPI = async () => {
    try {
      console.log('📝 Loading address from API...');
      const response = await fetch('http://nindam.sytes.net:5001/api/user/address', {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });
      
      if (response.ok) {
        const data = await response.json();
        console.log('📝 API address data:', data);
        if (data.address) {
          parseExistingAddress(data.address);
        }
      }
    } catch (error) {
      console.error('📝 Error loading address from API:', error);
    }
  };

  const parseExistingAddress = (addressString: string) => {
    try {
      // รูปแบบ: "ชื่อ | เบอร์ | บ้านเลขที่ ที่อยู่ละเอียด | อำเภอ ตำบล จังหวัด รหัสไปรษณีย์"
      const parts = addressString.split(' | ');
      if (parts.length >= 4) {
        setFullName(parts[0] || '');
        setPhoneNumber(parts[1] || '');
        
        // แยกบ้านเลขที่และที่อยู่ละเอียด
        const addressParts = parts[2].split(' ');
        setHouseNumber(addressParts[0] || '');
        setAddressLine(addressParts.slice(1).join(' ') || '');
        
        // แยกอำเภอ ตำบล จังหวัด รหัสไปรษณีย์
        const locationParts = parts[3].split(' ');
        if (locationParts.length >= 4) {
          setDistrict(locationParts[0] || '');
          setSubdistrict(locationParts[1] || '');
          setProvince(locationParts[2] || '');
          setPostalCode(locationParts[3] || '');
        }
      }
    } catch (error) {
      console.error('📝 Error parsing address:', error);
    }
  };

  const handleOpenMap = async () => {
    console.log('🗺️ Full screen map button pressed');
    
    // Use the same location as the embedded map
    const mapUrl = 'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3885.6566495262805!2d100.9191991!3d13.1209244!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3102b67ef835f265%3A0x963c6129282e5cb!2z4Lih4Lir4Liy4Lin4Li04LiX4Lii4Liy4Lil4Lix4Lii4LmA4LiB4Lip4LiV4Lij4Lio4Liy4Liq4LiV4Lij4LmMIOC4p-C4tOC4l-C4ouC4suC5gOC4guC4leC4qOC4o-C4teC4o-C4suC4iuC4sg!5e0!3m2!1sth!2sth!4v1760273564754!5m2!1sth!2sth';
    
    // Convert embed URL to regular Google Maps URL
    const regularMapUrl = 'https://www.google.com/maps/place/%E0%B8%AB%E0%B9%89%E0%B8%AD%E0%B8%84%E0%B8%A3%E0%B8%B4%E0%B8%AA%E0%B8%95%E0%B8%B1%E0%B8%A5%E0%B8%95%E0%B8%B6%E0%B8%81B/@13.1209244,100.9191991,17z';
    
    console.log('🗺️ Opening full screen map:', regularMapUrl);
    
    try {
      const supported = await Linking.canOpenURL(regularMapUrl);
      console.log('🗺️ URL supported:', supported);
      
      if (supported) {
        await Linking.openURL(regularMapUrl);
        console.log('🗺️ Full screen map opened successfully');
      } else {
        Alert.alert('ข้อผิดพลาด', 'ไม่สามารถเปิดแผนที่ได้');
      }
    } catch (error: any) {
      console.error('🗺️ Map error:', error);
      Alert.alert('ข้อผิดพลาด', `ไม่สามารถเปิดแผนที่ได้: ${error.message || 'Unknown error'}`);
    }
  };

  const handleSaveAddress = async () => {
    if (isSaving) return; // ป้องกันการกดซ้ำ
    
    console.log('💾 Save button pressed');
    console.log('📍 Source parameter at start:', source);
    setIsSaving(true);
    
    console.log('💾 Form data:', {
      fullName: fullName.trim(),
      phoneNumber: phoneNumber.trim(),
      houseNumber: houseNumber.trim(),
      addressLine: addressLine.trim(),
      province: province.trim(),
      district: district.trim(),
      subdistrict: subdistrict.trim(),
      postalCode: postalCode.trim()
    });

    // Validation - ตรวจสอบข้อมูลที่จำเป็น
    console.log('🔍 Validation check starting...');
    if (!fullName.trim()) {
      console.log('❌ Validation failed: Missing fullName');
      Alert.alert('⚠️ ข้อผิดพลาด', 'กรุณากรอกชื่อ-นามสกุล');
      setIsSaving(false);
      return;
    }
    if (!phoneNumber.trim()) {
      console.log('❌ Validation failed: Missing phoneNumber');
      Alert.alert('⚠️ ข้อผิดพลาด', 'กรุณากรอกเบอร์โทรศัพท์');
      setIsSaving(false);
      return;
    }
    if (!houseNumber.trim()) {
      console.log('❌ Validation failed: Missing houseNumber');
      Alert.alert('⚠️ ข้อผิดพลาด', 'กรุณากรอกบ้านเลขที่');
      setIsSaving(false);
      return;
    }
    if (!addressLine.trim()) {
      console.log('❌ Validation failed: Missing addressLine');
      Alert.alert('⚠️ ข้อผิดพลาด', 'กรุณากรอกที่อยู่ละเอียด');
      setIsSaving(false);
      return;
    }
    if (!province.trim()) {
      console.log('❌ Validation failed: Missing province');
      Alert.alert('⚠️ ข้อผิดพลาด', 'กรุณากรอกจังหวัด');
      setIsSaving(false);
      return;
    }
    if (!district.trim()) {
      console.log('❌ Validation failed: Missing district');
      Alert.alert('⚠️ ข้อผิดพลาด', 'กรุณากรอกอำเภอ');
      setIsSaving(false);
      return;
    }
    if (!subdistrict.trim()) {
      console.log('❌ Validation failed: Missing subdistrict');
      Alert.alert('⚠️ ข้อผิดพลาด', 'กรุณากรอกตำบล');
      setIsSaving(false);
      return;
    }
    if (!postalCode.trim()) {
      console.log('❌ Validation failed: Missing postalCode');
      Alert.alert('⚠️ ข้อผิดพลาด', 'กรุณากรอกรหัสไปรษณีย์');
      setIsSaving(false);
      return;
    }
    
    console.log('✅ Validation passed, proceeding to save...');

    try {
      const addressData = {
        full_name: fullName,
        phone_number: phoneNumber,
        province: province,
        district: district,
        subdistrict: subdistrict,
        postal_code: postalCode,
        house_number: houseNumber,
        address_line: addressLine,
        is_default: isDefault,
        address_label: addressLabel,
      };

      console.log('💾 Saving address:', addressData);
      console.log('💾 API URL:', 'http://nindam.sytes.net:5001/api/user/address');
      console.log('💾 Token:', token ? 'Present' : 'Missing');

      const response = await fetch('http://nindam.sytes.net:5001/api/user/address', {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(addressData),
      });

      console.log('💾 Response status:', response.status);
      const data = await response.json();
      console.log('💾 Response data:', data);

      if (response.ok) {
        console.log('✅ API call successful, updating user context...');
        console.log('✅ Save successful, redirecting...');
        console.log('📍 Source:', source);
        setIsSaving(false);
        
        // อัพเดต user context
        const fullAddress = `${fullName} | ${phoneNumber} | ${houseNumber} ${addressLine} | ${district} ${subdistrict} ${province} ${postalCode}`;
        if (user && updateUser) {
          const updatedUser = { ...user, address: fullAddress };
          updateUser(updatedUser); // อัพเดต AuthContext
          await AsyncStorage.setItem('auth_user', JSON.stringify(updatedUser));
        }
        
        // Redirect based on source
        console.log('📍 Source parameter:', source);
        if (source === 'checkout') {
          console.log('🛒 Redirecting to CheckoutScreen with temp address');
          const tempAddress = fullAddress;
          router.replace({ pathname: '/user/CheckoutScreen', params: { tempAddress } });
        } else {
          console.log('👤 Redirecting to UserProfileScreen');
          // Redirect พร้อมส่ง success message - ใช้ replace เพื่อให้ navigation stack ถูกต้อง
          router.replace('/user/UserProfileScreen?success=address_updated');
        }
        
        return; // Exit early to prevent further execution
      } else {
        throw new Error(data.error || 'Failed to save address');
      }
    } catch (error: any) {
      console.error('💾 Save address error:', error);
      
      // Fallback: บันทึกใน local storage
      try {
        const localAddress = {
          full_name: fullName,
          phone_number: phoneNumber,
          house_number: houseNumber,
          address_line: addressLine,
          province: province,
          district: district,
          subdistrict: subdistrict,
          postal_code: postalCode,
          is_default: isDefault,
          address_label: addressLabel,
          saved_at: new Date().toISOString()
        };
        
        // บันทึกใน AsyncStorage และอัพเดต user context
        const fullAddress = `${fullName} | ${phoneNumber} | ${houseNumber} ${addressLine} | ${district} ${subdistrict} ${province} ${postalCode}`;
        
        // อัพเดต user context
        if (user && updateUser) {
          const updatedUser = { ...user, address: fullAddress };
          updateUser(updatedUser); // อัพเดต AuthContext
          await AsyncStorage.setItem('auth_user', JSON.stringify(updatedUser));
        }
        
        console.log('✅ Local save successful, redirecting...');
        console.log('📍 Source:', source);
        setIsSaving(false);
        
        // Redirect based on source
        console.log('📍 Source parameter (fallback):', source);
        if (source === 'checkout') {
          console.log('🛒 Redirecting to CheckoutScreen with temp address (fallback)');
          const tempAddress = fullAddress;
          router.replace({ pathname: '/user/CheckoutScreen', params: { tempAddress } });
        } else {
          console.log('👤 Redirecting to UserProfileScreen');
          // Redirect พร้อมส่ง success message - ใช้ replace เพื่อให้ navigation stack ถูกต้อง
          router.replace('/user/UserProfileScreen?success=address_updated');
        }
        
        return; // Exit early to prevent further execution
      } catch (localError) {
        console.error('💾 Local save error:', localError);
        Alert.alert('ข้อผิดพลาด', 'ไม่สามารถบันทึกที่อยู่ได้');
        setIsSaving(false);
      }
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>แก้ไขที่อยู่</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView style={styles.content}>
        {/* Personal Information */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>ที่อยู่</Text>
          
          <Text style={styles.label}>ชื่อ นามสกุล</Text>
          <TextInput
            style={styles.input}
            value={fullName}
            onChangeText={setFullName}
            placeholder="กรอกชื่อ-นามสกุล"
            placeholderTextColor="#999"
          />

          <Text style={styles.label}>หมายเลขโทรศัพท์</Text>
          <TextInput
            style={styles.input}
            value={phoneNumber}
            onChangeText={setPhoneNumber}
            placeholder="กรอกเบอร์โทรศัพท์"
            placeholderTextColor="#999"
          />
        </View>

        {/* Address Information */}
        <View style={styles.section}>
          <Text style={styles.label}>บ้านเลขที่, ซอย,หมู่, ถนน, แขวง/ตำบล</Text>
          <TextInput
            style={styles.input}
            value={houseNumber}
            onChangeText={setHouseNumber}
            placeholder="กรอกบ้านเลขที่"
            placeholderTextColor="#999"
          />
          <TextInput
            style={[styles.input, styles.textArea]}
            value={addressLine}
            onChangeText={setAddressLine}
            placeholder="กรอกที่อยู่ละเอียด"
            placeholderTextColor="#999"
            multiline
            numberOfLines={3}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>จังหวัด, เขต/อำเภอ, แขวง/ตำบล, รหัสไปรษณีย์</Text>
          <TextInput
            style={styles.input}
            value={district}
            onChangeText={setDistrict}
            placeholder="กรอกอำเภอ"
            placeholderTextColor="#999"
          />
          <TextInput
            style={styles.input}
            value={subdistrict}
            onChangeText={setSubdistrict}
            placeholder="กรอกตำบล"
            placeholderTextColor="#999"
          />
          <TextInput
            style={styles.input}
            value={province}
            onChangeText={setProvince}
            placeholder="กรอกจังหวัด"
            placeholderTextColor="#999"
          />
          <TextInput
            style={styles.input}
            value={postalCode}
            onChangeText={setPostalCode}
            placeholder="กรอกรหัสไปรษณีย์"
            placeholderTextColor="#999"
          />
        </View>

        {/* Google Map */}
        <View style={styles.section}>
          <Text style={styles.label}>ตำแหน่งบนแผนที่</Text>
          <View style={styles.mapContainer}>
            <Text style={styles.mapLabel}>Google Maps</Text>
            <View style={styles.mapEmbed}>
              <iframe
                src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3885.6566495262805!2d100.9191991!3d13.1209244!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3102b67ef835f265%3A0x963c6129282e5cb!2z4Lih4Lir4Liy4Lin4Li04LiX4Lii4Liy4Lil4Lix4Lii4LmA4LiB4Lip4LiV4Lij4Lio4Liy4Liq4LiV4Lij4LmMIOC4p-C4tOC4l-C4ouC4suC5gOC4guC4leC4qOC4o-C4teC4o-C4suC4iuC4sg!5e0!3m2!1sth!2sth!4v1760273564754!5m2!1sth!2sth"
                width="100%"
                height="300"
                style={{ border: 0 }}
                allowFullScreen
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </View>
            <TouchableOpacity style={styles.mapButton} onPress={handleOpenMap}>
              <Text style={styles.mapButtonText}>🔍 เปิดแผนที่เต็มจอ</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Address Options */}
        <View style={styles.section}>
          <View style={styles.optionRow}>
            <Text style={styles.optionLabel}>เลือกเป็นที่อยู่ตั้งต้น</Text>
            <Switch
              value={isDefault}
              onValueChange={setIsDefault}
              trackColor={{ false: '#767577', true: '#81b0ff' }}
              thumbColor={isDefault ? '#f5dd4b' : '#f4f3f4'}
            />
          </View>

          <Text style={styles.label}>ติดป้ายเป็น:</Text>
          <View style={styles.labelButtons}>
            <TouchableOpacity
              style={[
                styles.labelButton,
                addressLabel === 'work' && styles.labelButtonSelected
              ]}
              onPress={() => setAddressLabel('work')}
            >
              <Text style={[
                styles.labelButtonText,
                addressLabel === 'work' && styles.labelButtonTextSelected
              ]}>
                ที่ทำงาน
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.labelButton,
                addressLabel === 'home' && styles.labelButtonSelected
              ]}
              onPress={() => setAddressLabel('home')}
            >
              <Text style={[
                styles.labelButtonText,
                addressLabel === 'home' && styles.labelButtonTextSelected
              ]}>
                บ้าน
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      {/* Action Buttons */}
      <View style={styles.footer}>
        <TouchableOpacity style={styles.deleteButton}>
          <Text style={styles.deleteButtonText}>ลบที่อยู่</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.confirmButton, isSaving && styles.confirmButtonDisabled]} 
          onPress={() => {
            console.log('✅ Confirm button pressed');
            handleSaveAddress();
          }}
          activeOpacity={0.7}
          disabled={isSaving}
        >
          {isSaving ? (
            <Text style={styles.confirmButtonText}>กำลังบันทึก...</Text>
          ) : (
            <Text style={styles.confirmButtonText}>ยืนยัน</Text>
          )}
        </TouchableOpacity>
      </View>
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
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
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
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  section: {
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
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
    marginTop: 15,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: '#f9f9f9',
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
    marginTop: 10,
  },
  mapContainer: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    overflow: 'hidden',
  },
  mapEmbed: {
    height: 300,
    backgroundColor: '#f0f0f0',
  },
  mapLabel: {
    backgroundColor: '#f0f0f0',
    padding: 8,
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
  },
  mapButton: {
    backgroundColor: '#4285f4',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  mapButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  optionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  optionLabel: {
    fontSize: 16,
    color: '#333',
  },
  labelButtons: {
    flexDirection: 'row',
    gap: 10,
  },
  labelButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
    backgroundColor: 'white',
  },
  labelButtonSelected: {
    backgroundColor: '#8B5CF6',
    borderColor: '#8B5CF6',
  },
  labelButtonText: {
    fontSize: 16,
    color: '#666',
  },
  labelButtonTextSelected: {
    color: 'white',
    fontWeight: '600',
  },
  footer: {
    flexDirection: 'row',
    padding: 20,
    gap: 15,
  },
  deleteButton: {
    flex: 1,
    borderWidth: 2,
    borderColor: '#ff4444',
    borderRadius: 8,
    padding: 15,
    alignItems: 'center',
    backgroundColor: 'white',
  },
  deleteButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ff4444',
  },
  confirmButton: {
    flex: 1,
    backgroundColor: '#28a745',
    borderRadius: 8,
    padding: 15,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 5,
  },
  confirmButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white',
  },
  confirmButtonDisabled: {
    backgroundColor: '#6c757d',
    opacity: 0.6,
  },
});

export default AddressFormScreen;





























