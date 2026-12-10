import { useContext } from 'react';
import { BottomTabBarHeightContext } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { spacing } from '../theme';

// The tab bar floats over the bottom of each tab's screen as a rounded pill, so screens
// scroll behind it. These numbers place it, and tell screens how much room to leave.

/** Height of the floating tab bar itself. */
export const TAB_BAR_HEIGHT = 68;

/** Gap between the tab bar and the bottom of the screen (or the home indicator area). */
export const tabBarBottomOffset = (bottomInset: number) => Math.max(bottomInset - 12, spacing.sm);

/**
 * Space a tab screen should leave at the bottom so its last content isn't hidden behind the
 * floating tab bar. Zero when the screen isn't inside the tabs (e.g. Events browsed as a guest).
 */
export const useTabBarSpace = (): number => {
  const insets = useSafeAreaInsets();
  const inTabs = useContext(BottomTabBarHeightContext) !== undefined;
  return inTabs ? TAB_BAR_HEIGHT + tabBarBottomOffset(insets.bottom) + spacing.sm : 0;
};
