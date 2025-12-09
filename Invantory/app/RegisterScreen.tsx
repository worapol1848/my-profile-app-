import React, { useState, useEffect } from 'react';
import {
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Animated,
  Dimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { API_CONFIG } from '../constants/api';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

const { width, height } = Dimensions.get('window');

const RegisterScreen = () => {
  const router = useRouter();
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [isLoading, setIsLoading] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastType, setToastType] = useState('success'); // 'success' or 'error'
  const toastAnimation = useState(new Animated.Value(-100))[0];

  const displayToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToastMessage(message);
    setToastType(type);
    setShowToast(true);
    
    Animated.timing(toastAnimation, {
      toValue: 0,
      duration: 300,
      useNativeDriver: true,
    }).start();
    
    setTimeout(() => {
      hideToast();
    }, 3000);
  };

  const hideToast = () => {
    Animated.timing(toastAnimation, {
      toValue: -100,
      duration: 300,
      useNativeDriver: true,
    }).start(() => {
      setShowToast(false);
    });
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const validateForm = () => {
    const { username, email, password, confirmPassword } = formData;
    
    if (!username.trim()) {
      Alert.alert('⚠️ ข้อผิดพลาด', 'กรุณากรอก Username');
      return false;
    }
    
    if (!email.trim()) {
      Alert.alert('⚠️ ข้อผิดพลาด', 'กรุณากรอก Email');
      return false;
    }
    
    if (!email.includes('@')) {
      Alert.alert('⚠️ ข้อผิดพลาด', 'กรุณากรอก Email ที่ถูกต้อง');
      return false;
    }
    
    if (!password.trim()) {
      Alert.alert('⚠️ ข้อผิดพลาด', 'กรุณากรอก Password');
      return false;
    }
    
    if (password.length < 6) {
      Alert.alert('⚠️ ข้อผิดพลาด', 'Password ต้องมีอย่างน้อย 6 ตัวอักษร');
      return false;
    }
    
    if (password !== confirmPassword) {
      Alert.alert('⚠️ ข้อผิดพลาด', 'Password และ Confirm Password ไม่ตรงกัน');
      return false;
    }
    
    return true;
  };

  const handleRegister = async () => {
    if (!validateForm()) return;
    
    setIsLoading(true);
    
    try {
      console.log('📝 Register attempt:', formData.username, formData.email);
      
      const response = await fetch(`${API_CONFIG.API_URL}/auth/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          username: formData.username.trim(),
          email: formData.email.trim(),
          password: formData.password.trim(),
        }),
      });
      
      const data = await response.json();
      
      if (response.ok) {
        console.log('✅ Registration successful');
        displayToast('สมัครสมาชิกสำเร็จแล้ว!', 'success');
        
        setTimeout(() => {
          router.replace('/LoginScreen');
        }, 2000);
      } else {
        console.log('❌ Registration failed:', data);
        
        if (data.errorType === 'USERNAME_EXISTS') {
          displayToast('Username นี้มีผู้ใช้แล้ว', 'error');
        } else if (data.errorType === 'EMAIL_EXISTS') {
          displayToast('Email นี้มีผู้ใช้แล้ว', 'error');
        } else {
          displayToast(data.error || 'ไม่สามารถสมัครสมาชิกได้', 'error');
        }
      }
    } catch (error: any) {
      console.error('❌ Registration error:', error);
      displayToast('เกิดข้อผิดพลาดในการสมัครสมาชิก', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <LinearGradient
        colors={['#FAFAFA', '#E1EAEE']}
        style={styles.gradient}
        start={{ x: 0.187, y: 0.378 }}
        end={{ x: 0.9, y: 0.9 }}
      >
        <KeyboardAvoidingView 
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboardView}
        >
          <View style={styles.content}>
            {/* Header with VELIN Logo */}
            <View style={styles.header}>
              <TouchableOpacity 
                style={styles.backButton}
                onPress={() => router.back()}
              >
                <Ionicons name="arrow-back" size={24} color="#708090" />
              </TouchableOpacity>
              
              <View style={styles.logoContainer}>
                <Text style={styles.brandName}>VELIN</Text>
              </View>
            </View>

            {/* Register Form */}
            <View style={styles.form}>
              <View style={styles.inputGroup}>
                <View style={styles.inputContainer}>
                  <Ionicons name="person-outline" size={20} color="#708090" style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder="กรอก username"
                    placeholderTextColor="#999"
                    value={formData.username}
                    onChangeText={(text) => handleInputChange('username', text)}
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={!isLoading}
                    underlineColorAndroid="transparent"
                    selectionColor="#B0C4DE"
                    outlineStyle="none"
                    focusable={false}
                  />
                </View>
              </View>

              <View style={styles.inputGroup}>
                <View style={styles.inputContainer}>
                  <Ionicons name="mail-outline" size={20} color="#708090" style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder="กรอก email"
                    placeholderTextColor="#999"
                    value={formData.email}
                    onChangeText={(text) => handleInputChange('email', text)}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={!isLoading}
                    underlineColorAndroid="transparent"
                    selectionColor="#B0C4DE"
                    outlineStyle="none"
                    focusable={false}
                  />
                </View>
              </View>

              <View style={styles.inputGroup}>
                <View style={styles.inputContainer}>
                  <Ionicons name="lock-closed-outline" size={20} color="#708090" style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder="กรอก password"
                    placeholderTextColor="#999"
                    value={formData.password}
                    onChangeText={(text) => handleInputChange('password', text)}
                    secureTextEntry
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={!isLoading}
                    underlineColorAndroid="transparent"
                    selectionColor="#B0C4DE"
                    outlineStyle="none"
                    focusable={false}
                  />
                </View>
              </View>

              <View style={styles.inputGroup}>
                <View style={styles.inputContainer}>
                  <Ionicons name="lock-closed-outline" size={20} color="#708090" style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder="ยืนยัน password"
                    placeholderTextColor="#999"
                    value={formData.confirmPassword}
                    onChangeText={(text) => handleInputChange('confirmPassword', text)}
                    secureTextEntry
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={!isLoading}
                    underlineColorAndroid="transparent"
                    selectionColor="#B0C4DE"
                    outlineStyle="none"
                    focusable={false}
                  />
                </View>
              </View>

              <TouchableOpacity
                style={[styles.registerButton, isLoading && styles.registerButtonDisabled]}
                onPress={handleRegister}
                disabled={isLoading}
              >
                <LinearGradient
                  colors={['#B0C4DE', '#A0B0C0']}
                  style={styles.registerButtonGradient}
                >
                  {isLoading ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.registerButtonText}>สมัครสมาชิก</Text>
                  )}
                </LinearGradient>
              </TouchableOpacity>
            </View>

            {/* Login Link */}
            <TouchableOpacity 
              style={styles.loginLink}
              onPress={() => router.push('/LoginScreen')}
            >
              <Text style={styles.loginLinkText}>
                มีบัญชีแล้ว? <Text style={styles.loginLinkBold}>เข้าสู่ระบบ</Text>
              </Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
        
        {/* Toast Notification */}
        {showToast && (
          <Animated.View 
            style={[
              styles.toast,
              {
                backgroundColor: toastType === 'success' ? '#4CAF50' : '#F44336',
                transform: [{ translateY: toastAnimation }],
              }
            ]}
          >
            <Text style={styles.toastText}>{toastMessage}</Text>
          </Animated.View>
        )}
      </LinearGradient>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F8FF',
  },
  gradient: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 30,
    width: '85%',
    alignSelf: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 40,
  },
  backButton: {
    position: 'absolute',
    top: 0,
    left: 0,
    padding: 10,
    zIndex: 1,
  },
  logoContainer: {
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 20,
  },
  brandName: {
    fontSize: 60,
    fontWeight: '900',
    color: '#B0C4DE',
    letterSpacing: 4,
    textShadowColor: '#708090',
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 4,
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginTop: 10,
  },
  form: {
    backgroundColor: 'white',
    borderRadius: 20,
    padding: 30,
    shadowColor: '#B0C4DE',
    shadowOffset: { 
      width: 0, 
      height: 10 
    },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 8,
    marginBottom: 30,
  },
  inputGroup: {
    marginBottom: 20,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E6E6FA',
    borderRadius: 15,
    paddingHorizontal: 15,
    paddingVertical: 12,
  },
  inputIcon: {
    marginRight: 12,
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: '#333',
    borderWidth: 0,
    outlineStyle: 'none',
  },
  registerButton: {
    borderRadius: 15,
    overflow: 'hidden',
    marginTop: 10,
  },
  registerButtonGradient: {
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  registerButtonDisabled: {
    opacity: 0.7,
  },
  registerButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
  loginLink: {
    alignItems: 'center',
    marginBottom: 30,
  },
  loginLinkText: {
    fontSize: 16,
    color: '#708090',
  },
  loginLinkBold: {
    color: '#708090',
    fontWeight: 'bold',
  },
  toast: {
    position: 'absolute',
    top: 50,
    left: 20,
    right: 20,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
    zIndex: 1000,
  },
  toastText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
});

export default RegisterScreen;