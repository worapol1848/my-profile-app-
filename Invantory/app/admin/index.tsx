import React from 'react';
import { useRouter, useFocusEffect } from 'expo-router';

const AdminIndex = () => {
  const router = useRouter();

  useFocusEffect(
    React.useCallback(() => {
      // Redirect to admin home page
      router.replace('/admin/homeadmin');
    }, [router])
  );

  return null;
};

export default AdminIndex;
