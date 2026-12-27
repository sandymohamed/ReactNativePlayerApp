import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import UiIcon, {IconName} from './UiIcon';
import {colors} from '../theme';

export type BrowseRoute = 'Main' | 'Live' | 'Search' | 'Favorite' | 'Settings';
const tabs: {route: BrowseRoute; icon: IconName; label: string}[] = [
  {route: 'Main', icon: 'home', label: 'Home'},
  {route: 'Live', icon: 'live', label: 'Live'},
  {route: 'Search', icon: 'search', label: 'Search'},
  {route: 'Favorite', icon: 'bookmark', label: 'My list'},
  {route: 'Settings', icon: 'settings', label: 'Settings'},
];
export default function MobileNavigation({active, onNavigate}: {active: BrowseRoute; onNavigate: (route: BrowseRoute) => void}) {
  const insets = useSafeAreaInsets();
  return <View style={[styles.bar, {paddingBottom: Math.max(6, insets.bottom)}]}>
    {tabs.map(tab => {
      const selected = tab.route === active;
      return <Pressable key={tab.route} accessibilityRole="tab" accessibilityState={{selected}} onPress={() => onNavigate(tab.route)} style={({pressed}) => [styles.tab, pressed && styles.pressed]}>
        <View style={[styles.indicator, selected && styles.selected]}><UiIcon name={tab.icon} size={22} color={selected ? colors.primaryLight : colors.textTertiary}/></View>
        <Text style={[styles.label, selected && styles.activeLabel]}>{tab.label}</Text>
      </Pressable>;
    })}
  </View>;
}
const styles = StyleSheet.create({
  bar: {flexDirection: 'row', backgroundColor: colors.backgroundSecondary, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.borderLight, paddingTop: 5},
  tab: {flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', gap: 3},
  indicator: {width: 46, height: 29, borderRadius: 15, alignItems: 'center', justifyContent: 'center'},
  selected: {backgroundColor: colors.focusRing},
  pressed: {opacity: .65},
  label: {fontSize: 10, color: colors.textTertiary},
  activeLabel: {color: colors.primaryLight, fontWeight: '700'},
});
