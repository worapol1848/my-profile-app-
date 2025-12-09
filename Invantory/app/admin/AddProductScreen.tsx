import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  TextInput,
  Image,
  SafeAreaView,
  Dimensions,
  Modal,
} from 'react-native';
import { useRouter, Stack } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { API_CONFIG } from '../../constants/api';
import { StatusBar } from 'expo-status-bar';
import * as ImagePicker from 'expo-image-picker';

const { width: screenWidth } = Dimensions.get('window');

const AddProductScreen = () => {
  const router = useRouter();
  const { token } = useAuth();
  const [loading, setLoading] = useState(false);
  
  // Product form states
  const [productName, setProductName] = useState('');
  const [productCategory, setProductCategory] = useState('');
  const [productBrand, setProductBrand] = useState('');
  const [productPrice, setProductPrice] = useState('');
  const [productDescription, setProductDescription] = useState('');
  const [productLocation, setProductLocation] = useState('');
  const [productCode, setProductCode] = useState('');
  const [productImage, setProductImage] = useState(null);
  
  // Sizes management
  const [sizes, setSizes] = useState([]);
  const [productSizes, setProductSizes] = useState([]);
  const [showAddSizeModal, setShowAddSizeModal] = useState(false);
  const [newSizeName, setNewSizeName] = useState('');
  const [newSizeQuantity, setNewSizeQuantity] = useState('');

  useEffect(() => {
    fetchSizes();
  }, []);

  const fetchSizes = async () => {
    try {
      const response = await fetch(`${API_CONFIG.API_URL}/sizes`);
      const data = await response.json();
      setSizes(data);
    } catch (error) {
      console.error('Error fetching sizes:', error);
    }
  };

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled) {
      setProductImage(result.assets[0]);
    }
  };

  const addSizeToProduct = () => {
    if (!newSizeName || !newSizeQuantity) {
      Alert.alert('ข้อผิดพลาด', 'กรุณากรอกชื่อไซต์และจำนวน');
      return;
    }

    const quantity = parseInt(newSizeQuantity);
    if (isNaN(quantity) || quantity <= 0) {
      Alert.alert('ข้อผิดพลาด', 'กรุณากรอกจำนวนที่ถูกต้อง');
      return;
    }

    // Check if size already exists
    const existingSize = productSizes.find(ps => ps.size_name === newSizeName);
    if (existingSize) {
      Alert.alert('ข้อผิดพลาด', 'ไซต์นี้มีอยู่แล้ว');
      return;
    }

    const newProductSize = {
      size_name: newSizeName,
      stock_quantity: quantity,
      temp_id: Date.now() // Temporary ID for frontend
    };

    setProductSizes([...productSizes, newProductSize]);
    setNewSizeName('');
    setNewSizeQuantity('');
    setShowAddSizeModal(false);
  };

  const removeSizeFromProduct = (tempId) => {
    setProductSizes(productSizes.filter(ps => ps.temp_id !== tempId));
  };

  const createNewSize = async () => {
    if (!newSizeName) {
      Alert.alert('ข้อผิดพลาด', 'กรุณากรอกชื่อไซต์');
      return;
    }

    try {
      const response = await fetch(`${API_CONFIG.API_URL}/sizes`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name: newSizeName }),
      });

      if (response.ok) {
        const data = await response.json();
        Alert.alert('สำเร็จ', 'เพิ่มไซต์ใหม่เรียบร้อยแล้ว');
        fetchSizes(); // Refresh sizes list
        setNewSizeName('');
      } else {
        const errorData = await response.json();
        Alert.alert('ข้อผิดพลาด', errorData.error || 'ไม่สามารถเพิ่มไซต์ได้');
      }
    } catch (error) {
      console.error('Error creating size:', error);
      Alert.alert('ข้อผิดพลาด', 'ไม่สามารถเพิ่มไซต์ได้');
    }
  };

  const submitProduct = async () => {
    if (!productName || !productCategory || !productBrand || !productPrice || productSizes.length === 0) {
      Alert.alert('ข้อผิดพลาด', 'กรุณากรอกข้อมูลให้ครบถ้วนและเพิ่มไซต์อย่างน้อย 1 ไซต์');
      return;
    }

    if (!productImage) {
      Alert.alert('ข้อผิดพลาด', 'กรุณาเลือกรูปภาพสินค้า');
      return;
    }

    setLoading(true);

    try {
      // Upload image first
      const formData = new FormData();
      formData.append('image', {
        uri: productImage.uri,
        type: 'image/jpeg',
        name: 'product.jpg',
      } as any);

      const uploadResponse = await fetch(`${API_CONFIG.API_URL}/upload`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          // ไม่ต้องกำหนด Content-Type เพราะ React Native จะกำหนดเองเมื่อใช้ FormData
        },
        body: formData,
      });

      if (!uploadResponse.ok) {
        throw new Error('Failed to upload image');
      }

      const uploadData = await uploadResponse.json();
      const imageUrl = uploadData.imageUrl;

      // Create product
      const productResponse = await fetch(`${API_CONFIG.API_URL}/products`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: productName,
          category: productCategory,
          brand: productBrand,
          price: parseFloat(productPrice),
          description: productDescription,
          location: productLocation,
          productCode: productCode,
          image: imageUrl,
        }),
      });

      if (!productResponse.ok) {
        throw new Error('Failed to create product');
      }

      const productData = await productResponse.json();
      const productId = productData.product_id;

      // Add sizes to product
      for (const productSize of productSizes) {
        // Find size ID
        const size = sizes.find(s => s.name === productSize.size_name);
        if (size) {
          await fetch(`${API_CONFIG.API_URL}/products/${productId}/sizes`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              size_id: size.id,
              stock_quantity: productSize.stock_quantity,
            }),
          });
        }
      }

      Alert.alert('สำเร็จ', 'เพิ่มสินค้าเรียบร้อยแล้ว', [
        { text: 'ตกลง', onPress: () => router.back() }
      ]);

    } catch (error) {
      console.error('Error creating product:', error);
      Alert.alert('ข้อผิดพลาด', 'ไม่สามารถเพิ่มสินค้าได้');
    } finally {
      setLoading(false);
    }
  };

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
          <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
            {/* Header */}
            <View style={styles.header}>
              <View style={styles.headerTop}>
                <TouchableOpacity 
                  style={styles.backButton} 
                  onPress={() => router.back()}
                >
                  <Ionicons name="arrow-back" size={24} color="#2C3E50" />
                </TouchableOpacity>
                <Text style={styles.brandName}>เพิ่มสินค้า</Text>
                <View style={styles.headerSpacer} />
              </View>
            </View>

            {/* Product Form */}
            <View style={styles.formContainer}>
              {/* Product Image */}
              <View style={styles.imageSection}>
                <Text style={styles.sectionTitle}>รูปภาพสินค้า</Text>
                <TouchableOpacity style={styles.imagePicker} onPress={pickImage}>
                  {productImage ? (
                    <Image source={{ uri: productImage.uri }} style={styles.productImage} />
                  ) : (
                    <View style={styles.imagePlaceholder}>
                      <Ionicons name="camera" size={40} color="#666" />
                      <Text style={styles.imagePlaceholderText}>เลือกรูปภาพ</Text>
                    </View>
                  )}
                </TouchableOpacity>
              </View>

              {/* Product Details */}
              <View style={styles.inputSection}>
                <Text style={styles.sectionTitle}>รายละเอียดสินค้า</Text>
                
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>ชื่อสินค้า *</Text>
                  <TextInput
                    style={styles.textInput}
                    value={productName}
                    onChangeText={setProductName}
                    placeholder="กรอกชื่อสินค้า"
                    placeholderTextColor="#999"
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>หมวดหมู่ *</Text>
                  <TextInput
                    style={styles.textInput}
                    value={productCategory}
                    onChangeText={setProductCategory}
                    placeholder="กรอกหมวดหมู่"
                    placeholderTextColor="#999"
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>แบรนด์ *</Text>
                  <TextInput
                    style={styles.textInput}
                    value={productBrand}
                    onChangeText={setProductBrand}
                    placeholder="กรอกแบรนด์"
                    placeholderTextColor="#999"
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>ราคา *</Text>
                  <TextInput
                    style={styles.textInput}
                    value={productPrice}
                    onChangeText={setProductPrice}
                    placeholder="กรอกราคา"
                    placeholderTextColor="#999"
                    keyboardType="numeric"
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>รายละเอียด</Text>
                  <TextInput
                    style={[styles.textInput, styles.textArea]}
                    value={productDescription}
                    onChangeText={setProductDescription}
                    placeholder="กรอกรายละเอียดสินค้า"
                    placeholderTextColor="#999"
                    multiline
                    numberOfLines={3}
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>สถานที่เก็บ</Text>
                  <TextInput
                    style={styles.textInput}
                    value={productLocation}
                    onChangeText={setProductLocation}
                    placeholder="กรอกสถานที่เก็บ"
                    placeholderTextColor="#999"
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>รหัสสินค้า</Text>
                  <TextInput
                    style={styles.textInput}
                    value={productCode}
                    onChangeText={setProductCode}
                    placeholder="กรอกรหัสสินค้า"
                    placeholderTextColor="#999"
                  />
                </View>
              </View>

              {/* Sizes Management */}
              <View style={styles.sizesSection}>
                <View style={styles.sizesHeader}>
                  <Text style={styles.sectionTitle}>จัดการไซต์และสต็อก *</Text>
                  <TouchableOpacity 
                    style={styles.addSizeButton}
                    onPress={() => setShowAddSizeModal(true)}
                  >
                    <Ionicons name="add" size={20} color="#8B5CF6" />
                    <Text style={styles.addSizeButtonText}>เพิ่มไซต์</Text>
                  </TouchableOpacity>
                </View>

                {productSizes.length === 0 ? (
                  <View style={styles.emptySizes}>
                    <Text style={styles.emptySizesText}>ยังไม่มีไซต์</Text>
                    <Text style={styles.emptySizesSubtext}>กดปุ่ม "เพิ่มไซต์" เพื่อเพิ่มไซต์และสต็อก</Text>
                  </View>
                ) : (
                  <View style={styles.sizesList}>
                    {productSizes.map((productSize) => (
                      <View key={productSize.temp_id} style={styles.sizeItem}>
                        <View style={styles.sizeInfo}>
                          <Text style={styles.sizeName}>{productSize.size_name}</Text>
                          <Text style={styles.sizeQuantity}>จำนวน: {productSize.stock_quantity}</Text>
                        </View>
                        <TouchableOpacity 
                          style={styles.removeSizeButton}
                          onPress={() => removeSizeFromProduct(productSize.temp_id)}
                        >
                          <Ionicons name="trash" size={16} color="#ef4444" />
                        </TouchableOpacity>
                      </View>
                    ))}
                  </View>
                )}
              </View>

              {/* Submit Button */}
              <TouchableOpacity 
                style={[styles.submitButton, loading && styles.submitButtonDisabled]}
                onPress={submitProduct}
                disabled={loading}
              >
                <Text style={styles.submitButtonText}>
                  {loading ? 'กำลังบันทึก...' : 'เพิ่มสินค้า'}
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>

          {/* Add Size Modal */}
          <Modal
            visible={showAddSizeModal}
            transparent={true}
            animationType="slide"
            onRequestClose={() => setShowAddSizeModal(false)}
          >
            <View style={styles.modalOverlay}>
              <View style={styles.modalContainer}>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>เพิ่มไซต์</Text>
                  <TouchableOpacity 
                    onPress={() => setShowAddSizeModal(false)}
                    style={styles.closeButton}
                  >
                    <Ionicons name="close" size={24} color="#666" />
                  </TouchableOpacity>
                </View>
                
                <View style={styles.modalContent}>
                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>ชื่อไซต์</Text>
                    <TextInput
                      style={styles.textInput}
                      value={newSizeName}
                      onChangeText={setNewSizeName}
                      placeholder="เช่น S, M, L, 39, 40"
                      placeholderTextColor="#999"
                    />
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>จำนวนสต็อก</Text>
                    <TextInput
                      style={styles.textInput}
                      value={newSizeQuantity}
                      onChangeText={setNewSizeQuantity}
                      placeholder="กรอกจำนวน"
                      placeholderTextColor="#999"
                      keyboardType="numeric"
                    />
                  </View>

                  <View style={styles.modalActions}>
                    <TouchableOpacity 
                      style={styles.cancelButton}
                      onPress={() => setShowAddSizeModal(false)}
                    >
                      <Text style={styles.cancelButtonText}>ยกเลิก</Text>
                    </TouchableOpacity>
                    
                    <TouchableOpacity 
                      style={styles.confirmButton}
                      onPress={addSizeToProduct}
                    >
                      <Text style={styles.confirmButtonText}>เพิ่ม</Text>
                    </TouchableOpacity>
                  </View>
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
  scrollView: {
    flex: 1,
    paddingBottom: 50,
  },
  header: {
    paddingTop: 50,
    paddingBottom: 20,
    paddingHorizontal: 20,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  backButton: {
    padding: 5,
  },
  brandName: {
    fontSize: 24,
    fontWeight: '900',
    color: '#2C3E50',
    textShadowColor: '#BDC3C7',
    textShadowOffset: { width: 3, height: 3 },
    textShadowRadius: 6,
    textAlign: 'center',
    flex: 1,
  },
  headerSpacer: {
    width: 34,
  },
  formContainer: {
    paddingHorizontal: 20,
  },
  imageSection: {
    marginBottom: 30,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2C3E50',
    marginBottom: 15,
    textShadowColor: '#BDC3C7',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  imagePicker: {
    alignItems: 'center',
  },
  productImage: {
    width: 200,
    height: 200,
    borderRadius: 15,
  },
  imagePlaceholder: {
    width: 200,
    height: 200,
    borderRadius: 15,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#ddd',
    borderStyle: 'dashed',
  },
  imagePlaceholderText: {
    marginTop: 10,
    fontSize: 16,
    color: '#666',
  },
  inputSection: {
    marginBottom: 30,
  },
  inputGroup: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2C3E50',
    marginBottom: 8,
  },
  textInput: {
    backgroundColor: 'white',
    borderRadius: 10,
    paddingHorizontal: 15,
    paddingVertical: 12,
    fontSize: 16,
    color: '#333',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  sizesSection: {
    marginBottom: 30,
  },
  sizesHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  addSizeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#8B5CF6',
  },
  addSizeButtonText: {
    marginLeft: 5,
    fontSize: 14,
    fontWeight: '600',
    color: '#8B5CF6',
  },
  emptySizes: {
    backgroundColor: 'white',
    borderRadius: 10,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  emptySizesText: {
    fontSize: 16,
    color: '#666',
    marginBottom: 5,
  },
  emptySizesSubtext: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
  },
  sizesList: {
    backgroundColor: 'white',
    borderRadius: 10,
    padding: 15,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  sizeItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  sizeInfo: {
    flex: 1,
  },
  sizeName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2C3E50',
  },
  sizeQuantity: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  removeSizeButton: {
    padding: 5,
  },
  submitButton: {
    backgroundColor: '#8B5CF6',
    borderRadius: 10,
    paddingVertical: 15,
    alignItems: 'center',
    marginBottom: 30,
  },
  submitButtonDisabled: {
    backgroundColor: '#ccc',
  },
  submitButtonText: {
    fontSize: 18,
    fontWeight: '600',
    color: 'white',
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContainer: {
    backgroundColor: 'white',
    borderRadius: 20,
    width: '90%',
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
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2C3E50',
  },
  closeButton: {
    padding: 5,
  },
  modalContent: {
    padding: 20,
  },
  modalActions: {
    flexDirection: 'row',
    marginTop: 20,
    gap: 10,
  },
  cancelButton: {
    flex: 1,
    backgroundColor: '#f3f4f6',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#666',
  },
  confirmButton: {
    flex: 1,
    backgroundColor: '#8B5CF6',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  confirmButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white',
  },
});

export default AddProductScreen;

