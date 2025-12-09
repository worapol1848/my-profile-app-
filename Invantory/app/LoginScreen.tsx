import React, { useState } from 'react';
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
  Dimensions,
} from 'react-native';
import { useAuth } from '../contexts/AuthContext';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

const { width, height } = Dimensions.get('window');

const LoginScreen = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { login, user } = useAuth();
  const router = useRouter();

  const handleLogin = async () => {
    if (!username.trim() || !password.trim()) {
      Alert.alert('⚠️ ข้อผิดพลาด', 'กรุณากรอก Username และ Password');
      return;
    }

    setIsLoading(true);
    try {
      console.log('🚀 Login attempt:', username);
      const result = await login(username.trim(), password.trim());
      
      if (result.success && result.user) {
        console.log('✅ Login successful, user:', result.user);
        console.log('✅ User role:', result.user.role);
        
        // Redirect based on user role
        setTimeout(() => {
          if (result.user!.role === 'admin') {
            console.log('🔄 Redirecting to admin dashboard');
            router.replace('/admin/homeadmin');
          } else {
            console.log('🔄 Redirecting to user dashboard');
            router.replace('/user/homeuser');
          }
        }, 100);
      }
    } catch (error: any) {
      console.error('❌ Login error:', error.message);
      console.error('❌ Error details:', error);
      
      let errorTitle = '❌ เข้าสู่ระบบไม่สำเร็จ';
      let errorMessage = error.message || 'เกิดข้อผิดพลาดในการเข้าสู่ระบบ';
      
      Alert.alert(errorTitle, errorMessage);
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
              <View style={styles.logoContainer}>
                <Text style={styles.brandName}>VELIN</Text>
              </View>
            </View>

            {/* Login Form */}
            <View style={styles.form}>
              <View style={styles.inputGroup}>
                <View style={styles.inputContainer}>
                  <Ionicons name="person-outline" size={20} color="#708090" style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder="กรอก username"
                    placeholderTextColor="#999"
                    value={username}
                    onChangeText={setUsername}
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
                    value={password}
                    onChangeText={setPassword}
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
                style={[styles.loginButton, isLoading && styles.loginButtonDisabled]}
                onPress={handleLogin}
                disabled={isLoading}
              >
                <LinearGradient
                  colors={['#B0C4DE', '#A0B0C0']}
                  style={styles.loginButtonGradient}
                >
                  {isLoading ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.loginButtonText}>เข้าสู่ระบบ</Text>
                  )}
                </LinearGradient>
              </TouchableOpacity>
            </View>

            {/* Register Link */}
            <TouchableOpacity 
              style={styles.registerLink}
              onPress={() => router.push('/RegisterScreen')}
            >
              <Text style={styles.registerLinkText}>
                ยังไม่มีบัญชี? <Text style={styles.registerLinkBold}>สมัครสมาชิก</Text>
              </Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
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
    marginBottom: 50,
  },
  logoContainer: {
    alignItems: 'center',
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
    marginBottom: 25,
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
  loginButton: {
    borderRadius: 15,
    overflow: 'hidden',
    marginTop: 10,
  },
  loginButtonGradient: {
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loginButtonDisabled: {
    opacity: 0.7,
  },
  loginButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
  registerLink: {
    alignItems: 'center',
    marginBottom: 30,
  },
  registerLinkText: {
    fontSize: 16,
    color: '#708090',
  },
  registerLinkBold: {
    color: '#708090',
    fontWeight: 'bold',
  },
});

export default LoginScreen;