import { useEffect, useRef } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';

export default function IndexScreen() {
  const router = useRouter();
  const { user, token, isLoading } = useAuth();
  const lastUserId = useRef<number | null>(null); // เก็บ user_id ล่าสุดที่ได้ redirect ไปแล้ว

  useEffect(() => {
    // ตรวจสอบว่า user_id เปลี่ยนหรือไม่ (login/logout) เท่านั้น ไม่ใช่เมื่อ user object เปลี่ยน (เช่น address)
    const currentUserId = user?.user_id || null;

    // Check if user is logged in
    if (!isLoading && (!user || !token)) {
      // Not logged in, redirect to login (เฉพาะเมื่อ user_id เปลี่ยน หรือยังไม่ได้ redirect)
      if (lastUserId.current !== null) {
        lastUserId.current = null;
        setTimeout(() => {
          router.replace('/LoginScreen');
        }, 100);
      }
    } else if (!isLoading && user && token) {
      // User is logged in, redirect based on role (เฉพาะเมื่อ user_id เปลี่ยน หรือยังไม่ได้ redirect)
      if (lastUserId.current !== currentUserId) {
        lastUserId.current = currentUserId || null;
        setTimeout(() => {
          if (user.role === 'admin') {
            router.replace('/admin/homeadmin');
          } else if (user.role === 'user') {
            router.replace('/user/homeuser');
          }
          // If role is not admin or user, stay on this screen
        }, 100);
      }
    }
  }, [user?.user_id, token, isLoading]); // ใช้แค่ user_id เท่านั้น ไม่ใช่ user object ทั้งหมด

  // Show loading while checking auth
  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#8B5CF6" />
      </View>
    );
  }

  // Show loading while redirecting
  return (
    <View style={styles.loadingContainer}>
      <ActivityIndicator size="large" color="#8B5CF6" />
    </View>
  );
}
const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8f8f8',
  },
});
