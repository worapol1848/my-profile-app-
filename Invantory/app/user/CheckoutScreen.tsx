import React, { useState, useCallback } from 'react';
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
  Image,
  Modal,
} from 'react-native';
import { useRouter, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';

const API_BASE_URL = 'http://nindam.sytes.net:5001/api';

interface CartItem {
  product_id: number;
  name: string;
  price: number;
  quantity: number;
  image?: string;
  brand?: string;
  category?: string;
  sizes?: string;
  productCode?: string;
  orderName?: string;
  size_name?: string;
  size_id?: number;
  size_stock?: number;
}

const CheckoutScreen = () => {
  const router = useRouter();
  const { tempAddress } = useLocalSearchParams();
  const { user, token, logout } = useAuth();
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Format number with comma separator
  const formatNumber = (num: number) => {
    return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  // Form fields
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [notes, setNotes] = useState('');
  const [receiptImage, setReceiptImage] = useState<string | null>(null);
  const [userAddress, setUserAddress] = useState('');
  const [uploadingSlip, setUploadingSlip] = useState(false);
  const [slipPreviewVisible, setSlipPreviewVisible] = useState(false);
  
  // Credit card fields
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCVV, setCardCVV] = useState('');
  const [cardName, setCardName] = useState('');

  // Fetch cart and user address
  const fetchCart = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${API_BASE_URL}/cart`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      const data = await response.json();
      if (response.ok) {
        console.log('🛒 Cart items fetched:', data.cartItems);
        setCartItems(data.cartItems || []);
      }
    } catch (error: any) {
      console.error('Fetch cart error:', error);
    } finally {
      setLoading(false);
    }
  };

  // Fetch user address
  const fetchUserAddress = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/user/address`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      const data = await response.json();
      if (response.ok) {
        setUserAddress(data.address || '');
      }
    } catch (error: any) {
      console.error('Fetch address error:', error);
    }
  };

  useFocusEffect(
    useCallback(() => {
      if (user && token) {
        fetchCart();
        fetchUserAddress();
      }
      // ใช้ที่อยู่ชั่วคราวถ้ามีมาจากหน้าแก้ไขที่อยู่
      if (tempAddress && typeof tempAddress === 'string') {
        setUserAddress(tempAddress);
      }
    }, [user, token, tempAddress])
  );

  const calculateTotal = () => {
    return cartItems.reduce((sum, item) => sum + (Number(item.price || 0) * item.quantity), 0);
  };

  const handleCheckout = async () => {
    console.log('💳 handleCheckout called');
    console.log('💳 Payment method:', paymentMethod);

    try {
      // Handle different payment methods
      if (paymentMethod === 'cash') {
        // Cash on Delivery - Direct checkout
        console.log('💳 Processing cash payment...');
        await processOrder();
      } else if (paymentMethod === 'bank') {
        // Bank Transfer - Direct checkout (ข้อมูลการโอนแสดงอยู่แล้วในหน้า)
        console.log('💳 Processing bank payment...');
        await processOrder();
      } else if (paymentMethod === 'card') {
        // Credit/Debit Card - Direct checkout
        console.log('💳 Processing card payment...');
        await processOrder();
      }
    } catch (error) {
      console.error('💳 Checkout error:', error);
      Alert.alert('❌ ข้อผิดพลาด', 'เกิดข้อผิดพลาดในการชำระเงิน');
    }
  };

  const showBankPaymentDetails = () => {
    Alert.alert(
      '🏦 ข้อมูลการโอนเงิน',
      `ยอดรวม: ฿${formatNumber(calculateTotal())}\n\n` +
      `🏧 เลขบัญชี: 339-277-2214\n` +
      `🏛️ ธนาคาร: กสิกรไทย\n` +
      `👤 ชื่อบัญชี: บริษัท VELIN จำกัด\n` +
      `📱 โทร: 02-123-4567\n\n` +
      `💳 QR Code PromptPay\n` +
      `กรุณาสแกน QR Code หรือ\n` +
      `โอนเงินตามจำนวนที่ระบุ`,
      [
        { text: 'ยกเลิก', style: 'cancel' },
        {
          text: '📱 ดู QR Code',
          onPress: () => {
            Alert.alert(
              '📱 QR Code Payment',
              '🔍 สแกน QR Code ด้านล่าง\n\n' +
              '📊 QR Code: [QR CODE IMAGE]\n' +
              '💰 ยอด: ฿' + formatNumber(calculateTotal()) + '\n\n' +
              '🏧 หรือโอนเงินไปที่:\n' +
              'เลขบัญชี: 339-277-2214\n' +
              'ธนาคาร: กสิกรไทย\n' +
              'ชื่อบัญชี: บริษัท VELIN จำกัด\n\n' +
              '⚠️ กรุณาแนบหลักฐานการโอน',
              [
                { text: 'ยกเลิก', style: 'cancel' },
                {
                  text: '📤 อัพโหลดสลิป',
                  onPress: () => {
                    handleUploadReceipt();
                  },
                },
                {
                  text: '✅ ยืนยันการโอน',
                  onPress: async () => {
                    await processOrder();
                  },
                },
              ]
            );
          },
        },
        {
          text: '✅ ยืนยันการโอน',
          onPress: async () => {
            await processOrder();
          },
        },
      ]
    );
  };

  const processOrder = async () => {
    try {
      console.log('💳 Starting checkout process...');
      console.log('💳 Token available:', !!token);
      console.log('💳 Cart items count:', cartItems.length);
      console.log('💳 Payment method:', paymentMethod);
      console.log('💳 User address:', userAddress || user?.address);
      console.log('💳 Receipt image:', receiptImage);
      
      setSubmitting(true);
      
      // แปลง payment method เป็นภาษาไทย
      const getPaymentMethodThai = (method: string) => {
        switch (method) {
          case 'cash': return 'เงินสด';
          case 'bank': return 'ธนาคาร';
          case 'card': return 'เครดิต';
          default: return 'เงินสด';
        }
      };
      
      const orderData = {
        shipping_address: userAddress || user?.address || 'Default Address', // ใช้ที่อยู่ที่เลือกแล้ว
        phone_number: '', // ใช้เบอร์จากที่อยู่แทน
        payment_method: getPaymentMethodThai(paymentMethod),
        notes: notes,
        slip_image: receiptImage, // Add slip image
      };
      
      console.log('Order data:', orderData);
      
      const response = await fetch(`${API_BASE_URL}/orders`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(orderData),
      });

      console.log('💳 Response status:', response.status);
      const data = await response.json();
      console.log('💳 Response data:', data);
      
      if (response.ok) {
        console.log('💳 Order created successfully:', data);
        
        // Reduce stock for each item in cart
        console.log('💳 Starting stock reduction...');
        for (const item of cartItems) {
          if (item.size_name) {
            try {
              await fetch(`${API_BASE_URL}/products/${item.product_id}/reduce-stock`, {
                method: 'POST',
                headers: {
                  'Authorization': `Bearer ${token}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  size_name: item.size_name,
                  quantity: item.quantity,
                }),
              });
              console.log(`📦 Reduced stock for product ${item.product_id}, size ${item.size_name}, quantity ${item.quantity}`);
            } catch (stockError) {
              console.error('Error reducing stock:', stockError);
              // Continue with order even if stock reduction fails
            }
          }
        }
        
        // Redirect to success page with order details
        console.log('💳 Redirecting to OrderSuccessScreen...');
        console.log('💳 Order ID:', data.order_id);
        console.log('💳 Total Amount:', data.total_amount);
        
        router.replace({
          pathname: '/user/OrderSuccessScreen',
          params: {
            orderId: data.order_id,
            totalAmount: Number(data.total_amount || 0).toFixed(2)
          }
        });
      } else {
        throw new Error(data.error || 'Failed to create order');
      }
    } catch (error: any) {
      console.error('Checkout error:', error);
      Alert.alert('ข้อผิดพลาด', error.message);
    } finally {
      setSubmitting(false);
    }
  };

  const testConnection = async () => {
    try {
      console.log('🧾 Testing connection to server...');
      const response = await fetch(`${API_BASE_URL}/test-slip`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ test: 'connection' }),
      });
      
      const data = await response.json();
      console.log('🧾 Test response:', data);
      Alert.alert('Test Result', JSON.stringify(data));
    } catch (error) {
      console.error('🧾 Test connection error:', error);
      Alert.alert('Test Error', error.message);
    }
  };

  const handleUploadReceipt = async () => {
    try {
      // ทดสอบการเชื่อมต่อก่อน
      await testConnection();
      
      const { launchImageLibraryAsync } = await import('expo-image-picker');
      
      const result = await launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        const imageAsset = result.assets[0];
        console.log('🧾 Selected slip image:', imageAsset);
        
        // อัปโหลดทันทีเมื่อเลือกรูป
        await uploadSlipDirectly(imageAsset);
      }
    } catch (error) {
      console.error('🧾 Error uploading slip:', error);
      Alert.alert('ข้อผิดพลาด', 'ไม่สามารถอัปโหลดสลิปได้');
    }
  };

  const uploadSlipDirectly = async (imageAsset: any) => {
    try {
      setUploadingSlip(true);
      console.log('🧾 Starting direct slip upload...');

      // สร้างชื่อไฟล์ใหม่ที่ไม่ซ้ำ
      const timestamp = Date.now();
      const fileExtension = imageAsset.fileName?.split('.').pop() || 'jpg';
      const cleanFileName = `slip-${timestamp}.${fileExtension}`;
      console.log('🧾 New clean file name:', cleanFileName);

      const uploadFormData = new FormData();
      
      // อ่านข้อมูลรูปภาพจริงจาก URI
      console.log('🧾 Reading slip data from URI:', imageAsset.uri);
      
      let imageFile: any = null;
      
      try {
        // ลองอ่านข้อมูลรูปภาพจาก URI
        const response = await fetch(imageAsset.uri);
        const blob = await response.blob();
        console.log('🧾 Blob created:', {
          size: blob.size,
          type: blob.type
        });
        
        // สร้างไฟล์จาก blob
        imageFile = new File([blob], cleanFileName, {
          type: imageAsset.mimeType || imageAsset.type || 'image/jpeg'
        });
        
        console.log('🧾 File created:', {
          name: imageFile.name,
          size: imageFile.size,
          type: imageFile.type
        });
        
        // ส่งไฟล์จริง
        uploadFormData.append('slip', imageFile);
        
        // ส่งข้อมูลเพิ่มเติม
        uploadFormData.append('slipData', JSON.stringify({
          uri: imageAsset.uri,
          type: imageAsset.mimeType || imageAsset.type || 'image/jpeg',
          name: cleanFileName,
          fileSize: imageAsset.fileSize,
          width: imageAsset.width,
          height: imageAsset.height,
          actualFileSize: imageFile.size
        }));
        
      } catch (error) {
        console.error('🧾 Error reading slip data:', error);
        
        // Fallback: ใช้วิธีเดิม
        imageFile = {
          uri: imageAsset.uri,
          type: imageAsset.mimeType || imageAsset.type || 'image/jpeg',
          name: cleanFileName,
        };
        
        uploadFormData.append('slip', imageFile as any);
        uploadFormData.append('slipData', JSON.stringify({
          uri: imageAsset.uri,
          type: imageAsset.mimeType || imageAsset.type || 'image/jpeg',
          name: cleanFileName,
          fileSize: imageAsset.fileSize,
          width: imageAsset.width,
          height: imageAsset.height
        }));
      }
      
      console.log('🧾 Slip asset details:', {
        uri: imageAsset.uri,
        mimeType: imageAsset.mimeType,
        type: imageAsset.type,
        fileName: imageAsset.fileName,
        fileSize: imageAsset.fileSize,
        width: imageAsset.width,
        height: imageAsset.height
      });
      
      console.log('🧾 FormData created, sending request to:', `${API_BASE_URL}/upload-slip`);
      console.log('🧾 Slip file details:', {
        uri: imageFile.uri,
        type: imageFile.type,
        name: imageFile.name
      });
      console.log('🧾 Token available:', !!token);
      // TS type for FormData in React Native doesn't expose entries(); cast to any for debug only
      console.log('🧾 FormData entries:', Array.from((uploadFormData as any).entries?.() || []));

      const response = await fetch(`${API_BASE_URL}/upload-slip`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
        body: uploadFormData,
      });

      console.log('🧾 Upload response status:', response.status);

      if (response.status === 401) {
        const err = await response.json().catch(() => ({}));
        if (err.expired || err.message?.includes('expired')) {
          Alert.alert('Token หมดอายุ กรุณาเข้าสู่ระบบใหม่');
          setTimeout(async () => {
            await logout();
            router.replace('/LoginScreen');
          }, 2000);
          return;
        }
        throw new Error('ไม่มีสิทธิ์อัปโหลดสลิป');
      }

      const data = await response.json();
      console.log('🧾 Upload response data:', data);

      if (response.ok && data.success) {
        // อัพเดต receipt image ด้วยรูปภาพใหม่
        const slipUrl = data.slipUrl;
        console.log('🧾 Slip URL from server:', slipUrl);
        
        // สร้าง full URL สำหรับแสดงรูป
        const fullSlipUrl = slipUrl.startsWith('http') ? slipUrl : `${API_BASE_URL}${slipUrl}`;
        console.log('🧾 Full slip URL:', fullSlipUrl);
        
        setReceiptImage(fullSlipUrl);
        console.log('✅ Slip uploaded successfully. URL:', fullSlipUrl);
        Alert.alert('สำเร็จ', 'อัพโหลดสลิปเรียบร้อยแล้ว');
      } else {
        console.log('🧾 Upload failed - Response not ok or data.success is false');
        console.log('🧾 Response status:', response.status);
        console.log('🧾 Data:', data);
        throw new Error(data.error || 'อัปโหลดสลิปไม่สำเร็จ');
      }
    } catch (error: any) {
      console.error('🧾 Upload error:', error);
      Alert.alert('ข้อผิดพลาด', `เกิดข้อผิดพลาดในการอัปโหลด: ${error.message}`);
    } finally {
      setUploadingSlip(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#8B5CF6" />
        </View>
      </SafeAreaView>
    );
  }

  if (cartItems.length === 0) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerContainer}>
          <Text style={styles.emptyIcon}>🛒</Text>
          <Text style={styles.emptyText}>ตะกร้าว่างเปล่า</Text>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.replace('/(tabs)')}
          >
            <Text style={styles.backButtonText}>กลับไปเลือกสินค้า</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.headerBackButton}>
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>💳 ชำระเงิน</Text>
        <TouchableOpacity 
          style={styles.logoutButton} 
          onPress={() => {
            console.log('🚪 CheckoutScreen logout button pressed');
            Alert.alert('ออกจากระบบ', 'คุณต้องการออกจากระบบหรือไม่?', [
              { text: 'ยกเลิก', style: 'cancel' },
              {
                text: 'ออกจากระบบ',
                style: 'destructive',
                onPress: async () => {
                  try {
                    console.log('🚪 CheckoutScreen logout...');
                    // Clear auth data
                    await logout();
                    console.log('🚪 CheckoutScreen logout successful, navigating to login...');
                    router.replace('/LoginScreen');
                    // Also try push as backup
                    setTimeout(() => {
                      router.push('/LoginScreen');
                    }, 100);
                  } catch (error) {
                    console.error('🚪 CheckoutScreen logout error:', error);
                    Alert.alert('ข้อผิดพลาด', 'ไม่สามารถออกจากระบบได้');
                  }
                },
              },
            ]);
          }}
          activeOpacity={0.7}
        >
          <Text style={styles.logoutText}>🚪</Text>
        </TouchableOpacity>
      </View>

      {/* Single Column Layout */}
      <ScrollView style={styles.scrollContainer} showsVerticalScrollIndicator={false}>
          {/* Order Summary - ด้านบนสุด */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>📋 สรุปคำสั่งซื้อ</Text>
            <View style={styles.orderSummaryCard}>
              {cartItems.map((item, index) => (
                <View key={index} style={styles.summaryItem}>
                  <View style={styles.summaryItemImage}>
                    {item.image && item.image !== 'null' && item.image !== '' ? (
                      <Image 
                        source={{ uri: item.image }} 
                        style={styles.summaryImage}
                        onError={() => console.log('❌ Image load error for:', item.image)}
                      />
                    ) : (
                      <View style={styles.summaryPlaceholder}>
                        <Text style={styles.summaryPlaceholderText}>No Image</Text>
                      </View>
                    )}
                  </View>
                  
                  <View style={styles.summaryItemInfo}>
                    <Text style={styles.summaryItemName}>{item.name}</Text>
                    
                    {/* Product Details */}
                    <View style={styles.summaryProductDetails}>
                      {item.brand && (
                        <Text style={styles.summaryProductDetail}>{item.brand}</Text>
                      )}
                      {item.size_name && (
                        <Text style={styles.summaryProductDetail}>ไซต์: {item.size_name}</Text>
                      )}
                      {item.productCode && (
                        <Text style={styles.summaryProductDetail}>รหัส: {item.productCode}</Text>
                      )}
                    </View>
                    
                    <View style={styles.summaryQuantityPrice}>
                      <Text style={styles.summaryQuantity}>จำนวน: {item.quantity} ชิ้น</Text>
                      <Text style={styles.summaryPricePerUnit}>ราคา: ฿{formatNumber(Number(item.price))}/ชิ้น</Text>
                    </View>
                    
                    <Text style={styles.summaryItemTotal}>รวม: ฿{formatNumber(Number(item.price || 0) * item.quantity)}</Text>
                  </View>
                </View>
              ))}
              
              <View style={styles.summaryTotalContainer}>
                <Text style={styles.summaryTotalLabel}>ยอดรวมทั้งหมด:</Text>
                <Text style={styles.summaryTotalAmount}>฿{formatNumber(calculateTotal())}</Text>
              </View>
            </View>
          </View>

          {/* Contact Information */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>📧 ข้อมูลติดต่อ</Text>
            <View style={styles.contactInfo}>
              <Text style={styles.contactLabel}>อีเมล:</Text>
              <Text style={styles.contactValue}>{user?.email || '-'}</Text>
            </View>
            <View style={styles.contactInfo}>
              <Text style={styles.contactLabel}>ชื่อผู้ใช้:</Text>
              <Text style={styles.contactValue}>{user?.username || '-'}</Text>
            </View>
          </View>

          {/* Shipping Address */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>🚚 ที่อยู่จัดส่ง</Text>
            <View style={styles.addressContainer}>
              <Text style={styles.addressText}>{userAddress || user?.address || 'ยังไม่ได้ตั้งค่าที่อยู่'}</Text>
              <TouchableOpacity 
                style={styles.editAddressButton}
                onPress={() => {
                  console.log('🏠 Edit Address button pressed');
                  console.log('🏠 Navigating to AddressFormScreen');
                  router.replace('/user/AddressFormScreen?source=checkout');
                }}
              >
                <Text style={styles.editAddressText}>แก้ไขที่อยู่</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Payment Method */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>💳 วิธีการชำระเงิน</Text>
            
            <TouchableOpacity
              style={[
                styles.paymentOption,
                paymentMethod === 'cash' && styles.paymentOptionActive,
              ]}
              onPress={() => setPaymentMethod('cash')}
            >
              <Text style={styles.paymentIcon}>💵</Text>
              <Text style={styles.paymentText}>เงินสด (Cash on Delivery)</Text>
              {paymentMethod === 'cash' && <Text style={styles.checkmark}>✓</Text>}
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.paymentOption,
                paymentMethod === 'bank' && styles.paymentOptionActive,
              ]}
              onPress={() => setPaymentMethod('bank')}
            >
              <Text style={styles.paymentIcon}>🏦</Text>
              <Text style={styles.paymentText}>โอนเงินผ่านธนาคาร</Text>
              {paymentMethod === 'bank' && <Text style={styles.checkmark}>✓</Text>}
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.paymentOption,
                paymentMethod === 'card' && styles.paymentOptionActive,
              ]}
              onPress={() => setPaymentMethod('card')}
            >
              <Text style={styles.paymentIcon}>💳</Text>
              <Text style={styles.paymentText}>บัตรเครดิต/เดบิต</Text>
              {paymentMethod === 'card' && <Text style={styles.checkmark}>✓</Text>}
            </TouchableOpacity>

            {/* Bank Transfer Details */}
            {paymentMethod === 'bank' && (
              <View style={styles.paymentDetails}>
                <Text style={styles.paymentDetailsTitle}>ข้อมูลการโอนเงิน</Text>
                <View style={styles.bankInfoContainer}>
                  <Text style={styles.bankInfoTitle}>ธนาคาร: กสิกรไทย</Text>
                  <Text style={styles.bankInfoText}>เลขบัญชี: 339-277-2214</Text>
                  <Text style={styles.bankInfoText}>ชื่อบัญชี: บริษัท VELIN จำกัด</Text>
                  <Text style={styles.bankInfoText}>โทร: 02-123-4567</Text>
                  <Text style={styles.bankInfoAmount}>ยอดที่ต้องโอน: ฿{formatNumber(calculateTotal())}</Text>
                </View>
                <View style={styles.qrCodeContainer}>
                  <Text style={styles.qrCodeTitle}>QR Code สำหรับ PromptPay</Text>
                  <Image 
                    source={{ uri: 'http://nindam.sytes.net:5001/~std6530251103/QR code/QR code.jpg' }}
                    style={styles.qrCodeImage}
                    onError={() => console.log('❌ QR Code load error')}
                  />
                  <Text style={styles.qrCodeNote}>สแกน QR Code เพื่อโอนเงิน</Text>
                </View>
                
                {/* Slip Upload Section */}
                <View style={styles.slipUploadContainer}>
                  <Text style={styles.slipUploadTitle}>แนบหลักฐานการโอนเงิน</Text>
                  
                  {receiptImage ? (
                    <View style={styles.slipImageContainer}>
                      <TouchableOpacity activeOpacity={0.8} onPress={() => setSlipPreviewVisible(true)}>
                        <Image 
                          source={{ uri: receiptImage }} 
                          style={styles.slipImageLarge}
                        />
                      </TouchableOpacity>
                      <Text style={styles.slipImageText}>แตะที่รูปเพื่อขยายเต็มจอ</Text>
                      <TouchableOpacity 
                        style={[styles.changeSlipButton, uploadingSlip && styles.uploadButtonDisabled]}
                        onPress={handleUploadReceipt}
                        disabled={uploadingSlip}
                      >
                        <Text style={styles.changeSlipButtonText}>
                          {uploadingSlip ? 'กำลังอัปโหลด...' : 'เปลี่ยนรูปสลิป'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <TouchableOpacity 
                      style={[styles.uploadSlipButton, uploadingSlip && styles.uploadButtonDisabled]}
                      onPress={handleUploadReceipt}
                      disabled={uploadingSlip}
                    >
                      <Text style={styles.uploadSlipButtonText}>
                        {uploadingSlip ? 'กำลังอัปโหลด...' : '📷 อัปโหลดรูปสลิป'}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            )}

            {/* Credit Card Form */}
            {paymentMethod === 'card' && (
              <View style={styles.paymentDetails}>
                <Text style={styles.paymentDetailsTitle}>ข้อมูลบัตรเครดิต/เดบิต</Text>
                <View style={styles.cardForm}>
                  <TextInput
                    style={styles.cardInput}
                    placeholder="หมายเลขบัตร"
                    placeholderTextColor="#999"
                    value={cardNumber}
                    onChangeText={setCardNumber}
                    keyboardType="numeric"
                  />
                  <View style={styles.cardRow}>
                    <TextInput
                      style={[styles.cardInput, styles.cardInputHalf]}
                      placeholder="MM/YY"
                      placeholderTextColor="#999"
                      value={cardExpiry}
                      onChangeText={setCardExpiry}
                    />
                    <TextInput
                      style={[styles.cardInput, styles.cardInputHalf]}
                      placeholder="CVV"
                      placeholderTextColor="#999"
                      value={cardCVV}
                      onChangeText={setCardCVV}
                      secureTextEntry
                    />
                  </View>
                  <TextInput
                    style={styles.cardInput}
                    placeholder="ชื่อบนบัตร"
                    placeholderTextColor="#999"
                    value={cardName}
                    onChangeText={setCardName}
                  />
                </View>
              </View>
            )}
          </View>


          {/* Notes */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>📝 หมายเหตุ (ถ้ามี)</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="ข้อความเพิ่มเติม..."
              placeholderTextColor="#999"
              value={notes}
              onChangeText={setNotes}
              multiline
              numberOfLines={3}
            />
          </View>
        </ScrollView>

      {/* Submit Button */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.submitButton, submitting && styles.submitButtonDisabled]}
          onPress={() => {
            console.log('💳 Checkout button pressed');
            console.log('💳 Payment method:', paymentMethod);
            handleCheckout();
          }}
          disabled={submitting}
          activeOpacity={0.7}
        >
          {submitting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.submitButtonText}>
              ยืนยันการสั่งซื้อ (฿{formatNumber(calculateTotal())})
            </Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Fullscreen Slip Preview */}
      <Modal visible={slipPreviewVisible} transparent animationType="fade" onRequestClose={() => setSlipPreviewVisible(false)}>
        <View style={styles.previewBackdrop}>
          {receiptImage ? (
            <Image source={{ uri: receiptImage }} style={styles.previewImage} resizeMode="contain" />
          ) : null}
          <TouchableOpacity style={styles.previewCloseFab} onPress={() => setSlipPreviewVisible(false)}>
            <Text style={styles.previewCloseText}>✕</Text>
          </TouchableOpacity>
        </View>
      </Modal>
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
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },
  headerBackButton: {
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
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
  },
  homeButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  homeIcon: {
    fontSize: 24,
    color: '#8B5CF6',
  },
  logoutButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoutText: {
    fontSize: 20,
    color: '#ff4444',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyIcon: {
    fontSize: 80,
    marginBottom: 20,
  },
  emptyText: {
    fontSize: 18,
    color: '#999',
    marginBottom: 30,
  },
  backButton: {
    backgroundColor: '#8B5CF6',
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 10,
  },
  backButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  scrollContainer: {
    flex: 1,
    padding: 20,
    paddingBottom: 120, // เพิ่มพื้นที่สำหรับ submit button
  },
  section: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 20,
    marginBottom: 15,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 15,
  },
  orderItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  orderItemImageContainer: {
    marginRight: 15,
  },
  orderItemImage: {
    width: 60,
    height: 60,
    borderRadius: 8,
    backgroundColor: '#f0f0f0',
  },
  orderItemImagePlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  orderItemImageIcon: {
    fontSize: 24,
    color: '#999',
  },
  orderItemInfo: {
    flex: 1,
  },
  orderItemName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  productDetails: {
    marginBottom: 8,
  },
  productDetail: {
    fontSize: 12,
    color: '#666',
    marginBottom: 2,
    backgroundColor: '#f8f9fa',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    alignSelf: 'flex-start',
  },
  orderDetails: {
    flexDirection: 'row',
    gap: 15,
  },
  orderItemQty: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  orderItemPricePerUnit: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  orderItemPrice: {
    fontSize: 16,
    fontWeight: '600',
    color: '#8B5CF6',
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 15,
    paddingTop: 15,
    borderTopWidth: 2,
    borderTopColor: '#8B5CF6',
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  totalAmount: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#8B5CF6',
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
    marginTop: 10,
  },
  input: {
    backgroundColor: '#f8f8f8',
    borderRadius: 8,
    paddingHorizontal: 15,
    paddingVertical: 12,
    fontSize: 16,
    color: '#333',
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  addressText: {
    backgroundColor: '#f8f8f8',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    color: '#333',
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  addressContainer: {
    gap: 10,
  },
  editAddressButton: {
    backgroundColor: '#8B5CF6',
    borderRadius: 8,
    padding: 10,
    alignItems: 'center',
    marginBottom: 15,
  },
  editAddressText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  paymentOption: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f8f8',
    borderRadius: 10,
    padding: 15,
    marginBottom: 10,
    borderWidth: 2,
    borderColor: '#e9ecef',
  },
  paymentOptionActive: {
    borderColor: '#8B5CF6',
    backgroundColor: '#f3e8ff',
  },
  paymentIcon: {
    fontSize: 24,
    marginRight: 12,
  },
  paymentText: {
    flex: 1,
    fontSize: 16,
    color: '#333',
    fontWeight: '500',
  },
  checkmark: {
    fontSize: 20,
    color: '#8B5CF6',
    fontWeight: 'bold',
  },
  footer: {
    backgroundColor: 'white',
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#e9ecef',
  },
  submitButton: {
    backgroundColor: '#28a745',
    paddingVertical: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
  submitButtonDisabled: {
    backgroundColor: '#cccccc',
  },
  submitButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: '600',
  },
  uploadButton: {
    backgroundColor: '#28a745',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
    marginBottom: 10,
  },
  uploadButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  uploadStatusText: {
    fontSize: 12,
    color: '#28a745',
    textAlign: 'center',
    fontStyle: 'italic',
  },
  bankInfoContainer: {
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    padding: 15,
    marginBottom: 15,
  },
  bankInfoTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  bankInfoText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  bankInfoAmount: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#28a745',
    marginTop: 8,
  },
  qrCodeContainer: {
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    padding: 15,
  },
  qrCodeTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 10,
  },
  qrCodeImage: {
    width: 300,
    height: 300,
    borderRadius: 8,
    marginBottom: 10,
  },
  qrCodeNote: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
  },
  cardRow: {
    flexDirection: 'row',
    gap: 15,
  },
  cardRowItem: {
    flex: 1,
  },
  notesContainer: {
    position: 'relative',
  },
  deleteButton: {
    position: 'absolute',
    top: 10,
    right: 10,
    backgroundColor: '#ff4444',
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  deleteButtonText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
  },
  // Two Column Layout Styles
  twoColumnLayout: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: '#f8f8f8',
  },
  leftColumn: {
    flex: 2,
    paddingHorizontal: 15,
    paddingTop: 15,
  },
  rightColumn: {
    flex: 1,
    paddingHorizontal: 15,
    paddingTop: 15,
    backgroundColor: '#f8f8f8',
  },
  // Contact Information Styles
  contactInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  contactLabel: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  contactValue: {
    fontSize: 14,
    color: '#333',
    fontWeight: '600',
  },
  // Payment Details Styles
  paymentDetails: {
    marginTop: 15,
    padding: 15,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  paymentDetailsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 10,
  },
  cardForm: {
    gap: 10,
  },
  cardInput: {
    backgroundColor: 'white',
    borderRadius: 8,
    paddingHorizontal: 15,
    paddingVertical: 12,
    fontSize: 16,
    color: '#333',
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  cardInputHalf: {
    flex: 1,
  },
  // Order Summary Card Styles
  orderSummaryCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  orderSummaryTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
    marginBottom: 15,
    textAlign: 'center',
  },
  summaryItem: {
    flexDirection: 'row',
    marginBottom: 15,
    paddingBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  summaryItemImage: {
    width: 120,
    height: 120,
    marginRight: 15,
  },
  summaryImage: {
    width: '100%',
    height: '100%',
    borderRadius: 16,
    resizeMode: 'cover',
  },
  summaryPlaceholder: {
    width: '100%',
    height: '100%',
    backgroundColor: '#f8f9fa',
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  summaryPlaceholderText: {
    fontSize: 48,
    color: '#999',
  },
  summaryItemInfo: {
    flex: 1,
  },
  summaryItemName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  summaryProductDetails: {
    marginBottom: 10,
  },
  summaryProductDetail: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
    backgroundColor: '#f8f9fa',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  summaryQuantityPrice: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  summaryQuantity: {
    fontSize: 14,
    color: '#666',
  },
  summaryPricePerUnit: {
    fontSize: 14,
    color: '#28a745',
  },
  summaryItemTotal: {
    fontSize: 16,
    fontWeight: '600',
    color: '#28a745',
    textAlign: 'right',
  },
  summaryTotalContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 15,
    paddingTop: 15,
    borderTopWidth: 2,
    borderTopColor: '#8B5CF6',
  },
  summaryTotalLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  summaryTotalAmount: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#28a745',
  },
  // Slip Upload Styles
  slipUploadContainer: {
    marginTop: 20,
    padding: 15,
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  slipUploadTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 15,
    textAlign: 'center',
  },
  slipImageContainer: {
    alignItems: 'center',
  },
  slipImage: {
    width: 200,
    height: 150,
    borderRadius: 12,
    marginBottom: 10,
  },
  slipImageLarge: {
    width: 300,
    height: 220,
    borderRadius: 12,
    marginBottom: 10,
  },
  slipImageText: {
    fontSize: 14,
    color: '#28a745',
    marginBottom: 10,
    fontWeight: '500',
  },
  changeSlipButton: {
    backgroundColor: '#6c757d',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  changeSlipButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
  },
  uploadSlipButton: {
    backgroundColor: '#8B5CF6',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: 'center',
  },
  uploadSlipButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  uploadButtonDisabled: {
    backgroundColor: '#f0f0f0',
    opacity: 0.6,
  },
  previewBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.95)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  previewCloseFab: {
    position: 'absolute',
    top: 30,
    right: 20,
    backgroundColor: 'rgba(0,0,0,0.6)',
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.6)'
  },
  previewCloseText: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '700',
  },
});

export default CheckoutScreen;
