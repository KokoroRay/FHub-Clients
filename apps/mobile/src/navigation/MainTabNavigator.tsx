import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { MainTabParamList } from './types';
import { FeedScreen } from '../screens/feed/FeedScreen';
import { CourseListScreen } from '../screens/courses/CourseListScreen';
import { DirectMessagesScreen } from '../screens/messages/DirectMessagesScreen';
import { ResourcesHubScreen } from '../screens/resources/ResourcesHubScreen';
import { ProfileScreen } from '../screens/profile/ProfileScreen';
import { useTheme } from '../context/ThemeContext';

// Khởi tạo Bottom Tab Navigator cho 5 tab chính
const Tab = createBottomTabNavigator<MainTabParamList>();

// Thanh điều hướng 5 tab chính ở đáy màn hình (Bảng tin, Môn học, Tin nhắn, Tài nguyên, Cá nhân)
export const MainTabNavigator: React.FC = () => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.tabBarActive,
        tabBarInactiveTintColor: colors.tabBarInactive,
        tabBarStyle: [
          styles.tabBar,
          {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            height: 60 + (insets.bottom > 0 ? insets.bottom : Platform.OS === 'android' ? 8 : 6),
            paddingBottom: insets.bottom > 0 ? insets.bottom : Platform.OS === 'android' ? 8 : 6,
          },
        ],
        tabBarLabelStyle: styles.tabLabel,
        tabBarIcon: ({ focused, color, size }) => {
          // Tab Tin nhắn ở giữa được làm nổi bật bằng dạng pill
          if (route.name === 'MessagesTab') {
            return (
              <View
                style={[
                  styles.centerPill,
                  {
                    backgroundColor: focused ? colors.primary : colors.primaryLight,
                  },
                ]}
              >
                <Ionicons
                  name={focused ? 'chatbubbles' : 'chatbubbles-outline'}
                  size={20}
                  color={focused ? '#FFFFFF' : colors.primary}
                />
              </View>
            );
          }

          let iconName: keyof typeof Ionicons.glyphMap = 'compass-outline';
          if (route.name === 'FeedTab') {
            iconName = focused ? 'compass' : 'compass-outline';
          } else if (route.name === 'CoursesTab') {
            iconName = focused ? 'book' : 'book-outline';
          } else if (route.name === 'ResourcesTab') {
            iconName = focused ? 'library' : 'library-outline';
          } else if (route.name === 'ProfileTab') {
            iconName = focused ? 'person' : 'person-outline';
          }
          return <Ionicons name={iconName} size={size - 1} color={color} />;
        },
      })}
    >
      <Tab.Screen name="FeedTab" component={FeedScreen} options={{ title: 'Bảng tin' }} />
      <Tab.Screen name="CoursesTab" component={CourseListScreen} options={{ title: 'Môn học' }} />
      <Tab.Screen
        name="MessagesTab"
        component={DirectMessagesScreen}
        options={{ title: 'Tin nhắn' }}
      />
      <Tab.Screen
        name="ResourcesTab"
        component={ResourcesHubScreen}
        options={{ title: 'Tài nguyên' }}
      />
      <Tab.Screen name="ProfileTab" component={ProfileScreen} options={{ title: 'Cá nhân' }} />
    </Tab.Navigator>
  );
};

const styles = StyleSheet.create({
  tabBar: {
    borderTopWidth: 1,
    paddingTop: 6,
    elevation: 6,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  centerPill: {
    width: 40,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
