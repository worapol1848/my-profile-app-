import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { AuthProvider } from '../contexts/AuthContext';

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <AuthProvider>
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        <Stack>
          <Stack.Screen name="LoginScreen" options={{ headerShown: false }} />
          <Stack.Screen name="RegisterScreen" options={{ headerShown: false }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'Modal' }} />
          {/* Dashboard Screens */}
          <Stack.Screen name="admin/index" options={{ headerShown: false }} />
          <Stack.Screen name="user/index" options={{ headerShown: false }} />
          {/* Admin Screens */}
          <Stack.Screen name="admin/CreateProductScreen" options={{ headerShown: false }} />
          <Stack.Screen name="admin/EditProductScreen" options={{ headerShown: false }} />
          <Stack.Screen name="admin/ProductsScreen" options={{ headerShown: false }} />
          <Stack.Screen name="admin/NotificationsScreen" options={{ headerShown: false }} />
          <Stack.Screen name="admin/ProductDetailScreen" options={{ headerShown: false }} />
          <Stack.Screen name="admin/OrdersScreen" options={{ headerShown: false }} />
          <Stack.Screen name="admin/OrderDetailScreen" options={{ headerShown: false }} />
          <Stack.Screen name="admin/SelectImageScreen" options={{ headerShown: false }} />
          
          {/* User Screens */}
          <Stack.Screen name="user/UserProductsScreen" options={{ headerShown: false }} />
          <Stack.Screen name="user/UserProductDetailScreen" options={{ headerShown: false }} />
          <Stack.Screen name="user/CartScreen" options={{ headerShown: false }} />
          <Stack.Screen name="user/CheckoutScreen" options={{ headerShown: false }} />
          <Stack.Screen name="user/OrderDetailScreen" options={{ headerShown: false }} />
          <Stack.Screen name="user/OrderSuccessScreen" options={{ headerShown: false }} />
          <Stack.Screen name="user/AddressFormScreen" options={{ headerShown: false }} />
          
          {/* Profile Screens */}
          <Stack.Screen name="user/UserProfileScreen" options={{ headerShown: false }} />
          <Stack.Screen name="admin/AdminProfileScreen" options={{ headerShown: false }} />
          <Stack.Screen name="HomeScreen" options={{ headerShown: false }} />
        </Stack>
        <StatusBar style="auto" />
      </ThemeProvider>
    </AuthProvider>
  );
}
