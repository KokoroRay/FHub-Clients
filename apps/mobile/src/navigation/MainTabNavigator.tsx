import React from 'react';
import { Platform, StyleSheet } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { MainTabParamList } from './types';
import { FeedScreen } from '../screens/feed/FeedScreen';
import { CourseListScreen } from '../screens/courses/CourseListScreen';
import { QuestionListScreen } from '../screens/discussions/QuestionListScreen';
import { ResourcesHubScreen } from '../screens/resources/ResourcesHubScreen';
import { ProfileScreen } from '../screens/profile/ProfileScreen';
import { useTheme } from '../context/ThemeContext';

const Tab = createBottomTabNavigator<MainTabParamList>();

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
            height: 58 + (insets.bottom > 0 ? insets.bottom : Platform.OS === 'android' ? 8 : 6),
            paddingBottom: insets.bottom > 0 ? insets.bottom : Platform.OS === 'android' ? 8 : 6,
          },
        ],
        tabBarLabelStyle: styles.tabLabel,
        tabBarIcon: ({ focused, color, size }) => {
          let iconName: keyof typeof Ionicons.glyphMap = 'home-outline';
          if (route.name === 'FeedTab') {
            iconName = focused ? 'compass' : 'compass-outline';
          } else if (route.name === 'CoursesTab') {
            iconName = focused ? 'book' : 'book-outline';
          } else if (route.name === 'DiscussionsTab') {
            iconName = focused ? 'chatbubbles' : 'chatbubbles-outline';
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
        name="DiscussionsTab"
        component={QuestionListScreen}
        options={{ title: 'Hỏi đáp' }}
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
});
