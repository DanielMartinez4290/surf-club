import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { ProfileScreen } from '../screens/profile/ProfileScreen';
import { EventsScreen } from '../screens/events/EventsScreen';
import { MessagesScreen } from '../screens/messages/MessagesScreen';
import { colors, spacing } from '../theme';
import { TAB_BAR_HEIGHT, tabBarBottomOffset } from './tabBar';
import type { AppTabParamList } from './types';

const Tab = createBottomTabNavigator<AppTabParamList>();

// Outline icon when idle, filled when selected, so the current tab is obvious.
const ICONS: Record<keyof AppTabParamList, { idle: keyof typeof Ionicons.glyphMap; active: keyof typeof Ionicons.glyphMap }> = {
  Profile: { idle: 'person-outline', active: 'person' },
  Events: { idle: 'boat-outline', active: 'boat' },
  Messages: { idle: 'chatbubble-outline', active: 'chatbubble' },
};

export const AppTabs = () => {
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      // The bar floats above the home indicator itself, so it adds no safe-area padding of its own.
      safeAreaInsets={{ bottom: 0 }}
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.ocean,
        tabBarInactiveTintColor: colors.slate,
        // A floating rounded bar over the screen, rather than a strip across the bottom.
        tabBarStyle: [styles.bar, { bottom: tabBarBottomOffset(insets.bottom) }],
        tabBarItemStyle: styles.item,
        tabBarIcon: ({ color, size, focused }) => {
          const icons = ICONS[route.name as keyof AppTabParamList];
          return (
            <View style={[styles.iconPill, focused && styles.iconPillActive]}>
              <Ionicons name={focused ? icons.active : icons.idle} color={color} size={size} />
            </View>
          );
        },
        tabBarLabel: ({ color, focused, children }) => (
          <Text style={[styles.label, { color }, focused && styles.labelActive]}>{children}</Text>
        ),
      })}
    >
      <Tab.Screen name="Profile" component={ProfileScreen} />
      <Tab.Screen name="Events" component={EventsScreen} />
      <Tab.Screen name="Messages" component={MessagesScreen} />
    </Tab.Navigator>
  );
};

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    // Inset with margins: React Navigation pins the bar's left and right to the screen edges.
    marginHorizontal: spacing.md,
    height: TAB_BAR_HEIGHT,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    borderRadius: 28,
    borderTopWidth: 0,
    // Solid, so lists scrolling behind it don't show through.
    backgroundColor: '#F7F8F8',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
  item: { paddingVertical: 2 },
  iconPill: { width: 56, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  iconPillActive: { backgroundColor: 'rgba(11,93,102,0.12)' },
  label: { fontSize: 12, marginTop: 2 },
  labelActive: { fontWeight: '700' },
});
