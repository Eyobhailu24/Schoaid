import Constants from 'expo-constants';
import { Platform } from 'react-native';
export const distribution =
  Platform.OS === 'android' && Constants.expoConfig?.extra?.distribution === 'direct'
    ? 'direct'
    : 'store';
