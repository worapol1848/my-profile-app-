import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  ScrollView,
  Alert,
  SafeAreaView,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import AsyncStorage from '@react-native-async-storage/async-storage';

const API_BASE_URL = 'http://nindam.sytes.net:5001';

interface ImageItem {
  filename: string;
  url: string;
  path: string;
}

export default function SelectImageScreen() {
  const { token } = useAuth();
  const router = useRouter();
  const params = useLocalSearchParams();
  const [images, setImages] = useState<ImageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  useEffect(() => {
    loadExistingImages();
  }, []);

  const loadExistingImages = async () => {
    try {
      setLoading(true);
      console.log('📸 Loading existing images from:', `${API_BASE_URL}/api/existing-images`);
      
      const response = await fetch(`${API_BASE_URL}/api/existing-images`);
      
      console.log('📸 Response status:', response.status);
      
      if (response.ok) {
        const data = await response.json();
        console.log('📸 Response data:', data);
        setImages(data.images || []);
        console.log('📸 Loaded existing images:', data.images);
      } else {
        const errorText = await response.text();
        console.error('📸 Error response:', errorText);
        throw new Error('ไม่สามารถโหลดรูปภาพได้');
      }
    } catch (error: any) {
      console.error('📸 Error loading images:', error);
      Alert.alert('❌ ข้อผิดพลาด', 'ไม่สามารถโหลดรูปภาพได้: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectImage = (imageUrl: string) => {
    setSelectedImage(imageUrl);
    console.log('📸 Selected image:', imageUrl);
  };

  const handleConfirmSelection = async () => {
    if (!selectedImage) {
      Alert.alert('⚠️ ข้อผิดพลาด', 'กรุณาเลือกรูปภาพ');
      return;
    }

    console.log('🖼️ SelectImageScreen - Selected image:', selectedImage);
    console.log('🖼️ SelectImageScreen - Source:', params.source);
    console.log('🖼️ SelectImageScreen - ProductId:', params.productId);

    // ใช้ AsyncStorage ส่งข้อมูลรูปภาพที่เลือก
    try {
      const imageData = {
        selectedImage: selectedImage,
        source: params.source,
        productId: params.productId,
        timestamp: Date.now()
      };
      
      await AsyncStorage.setItem('selectedImageData', JSON.stringify(imageData));
      console.log('🖼️ Image data saved to AsyncStorage:', imageData);
      
      // กลับไปหน้าเดิมโดยใช้ router.back()
      router.back();
    } catch (error) {
      console.error('Navigation error:', error);
      // ถ้าเกิด error ให้ใช้ router.back() แทน
      router.back();
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#8B5CF6" />
          <Text style={styles.loadingText}>กำลังโหลดรูปภาพ...</Text>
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
        <Text style={styles.headerTitle}>เลือกรูปภาพ</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView style={styles.content}>
        <Text style={styles.sectionTitle}>รูปภาพที่มีอยู่แล้ว:</Text>
        
        {images.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>ไม่พบรูปภาพ</Text>
          </View>
        ) : (
          <View style={styles.imageGrid}>
            {images.map((image, index) => (
              <TouchableOpacity
                key={index}
                style={[
                  styles.imageCard,
                  selectedImage === image.url && styles.selectedCard
                ]}
                onPress={() => handleSelectImage(image.url)}
              >
                <Image
                  source={{ uri: image.url }}
                  style={styles.image}
                  onError={(error) => {
                    console.log('Image load error:', error.nativeEvent.error);
                  }}
                />
                <Text style={styles.imageName} numberOfLines={2}>
                  {image.filename}
                </Text>
                {selectedImage === image.url && (
                  <View style={styles.selectedOverlay}>
                    <Text style={styles.selectedText}>✓</Text>
                  </View>
                )}
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Bottom Button */}
      <View style={styles.bottomContainer}>
        <TouchableOpacity
          style={[
            styles.confirmButton,
            !selectedImage && styles.disabledButton
          ]}
          onPress={handleConfirmSelection}
          disabled={!selectedImage}
        >
          <Text style={[
            styles.confirmButtonText,
            !selectedImage && styles.disabledButtonText
          ]}>
            ใช้รูปภาพนี้
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  backButton: {
    padding: 8,
  },
  backIcon: {
    fontSize: 24,
    color: '#8B5CF6',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  placeholder: {
    width: 40,
  },
  content: {
    flex: 1,
    padding: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#6b7280',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 15,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 50,
  },
  emptyText: {
    fontSize: 16,
    color: '#6b7280',
  },
  imageGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  imageCard: {
    width: '48%',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 10,
    marginBottom: 15,
    borderWidth: 2,
    borderColor: 'transparent',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  selectedCard: {
    borderColor: '#8B5CF6',
  },
  image: {
    width: '100%',
    height: 120,
    borderRadius: 8,
    marginBottom: 8,
  },
  imageName: {
    fontSize: 12,
    color: '#6b7280',
    textAlign: 'center',
  },
  selectedOverlay: {
    position: 'absolute',
    top: 5,
    right: 5,
    backgroundColor: '#8B5CF6',
    borderRadius: 15,
    width: 30,
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
  selectedText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  bottomContainer: {
    padding: 20,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
  },
  confirmButton: {
    backgroundColor: '#8B5CF6',
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: 'center',
  },
  disabledButton: {
    backgroundColor: '#d1d5db',
  },
  confirmButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  disabledButtonText: {
    color: '#9ca3af',
  },
});
    
