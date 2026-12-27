import React, { memo, useCallback, useRef, useState } from 'react';

import {
  View,
  StyleSheet,
  Text,
  Pressable,
  type ListRenderItemInfo,
  FlatList,
  Platform,
  StyleProp,
  ViewStyle,
} from 'react-native';

import { colors } from '../theme/colors';
import { spacing, borderRadius } from '../theme/spacing';
import { typography } from '../theme/typography';
import { useLandscapeLayout } from '../utils/layout';

export type CategoryItem = {
  category_id: string;
  category_name: string;
};

interface CategoryRowProps {
  item: CategoryItem;
  selected: boolean;
  index: number;
  onSelect: (categoryId: string) => void;
  onFocusChange?: (index: number) => void;
}

const ROW_HEIGHT = 52;

const CategoryRow: React.FC<CategoryRowProps> = memo(
  ({ item, selected, index, onSelect, onFocusChange }) => {
    // const [nativeFocused, setNativeFocused] = useState(false);

    const handleFocus = useCallback(() => {
      if (Platform.isTV) onFocusChange?.(index);
    }, [index, onFocusChange]);

    // const handleFocus = useCallback(() => {
    //   setNativeFocused(true);
    //   onFocusChange?.(index);
    // }, [index, onFocusChange]);

    // const handleBlur = useCallback(() => {
    //   setNativeFocused(false);
    // }, []);

    const handlePress = useCallback(() => {
      onSelect(item.category_id);
    }, [item.category_id, onSelect]);

    return (
      <Pressable
        focusable={Platform.isTV}
        style={({ focused }) => ({
          ...styles.item,
          backgroundColor: focused
            ? colors.backgroundTertiary
            : selected
              ? colors.primary
              : 'transparent',
          borderWidth: focused ? 2 : selected ? 1 : 0,
          borderColor: focused
            ? colors.primary
            : selected
              ? colors.focus
              : 'transparent',
        })}
        onFocus={handleFocus}
        // onBlur={handleBlur}
        onPress={handlePress}
        accessibilityRole="button"
        accessibilityLabel={item.category_name}
        accessibilityState={{ selected }}>
        {/* {nativeFocused && <View style={styles.itemAccent} />} */}

        <Text
          style={[
            styles.itemText,
            selected && styles.itemTextSelected,
            // nativeFocused && styles.itemTextFocused,
          ]}
          numberOfLines={1}>
          {item.category_name}
        </Text>
      </Pressable>
    );
  },
);

interface CategorySidebarProps {
  title: string;
  categories: CategoryItem[];
  selectedId: string;
  onSelect: (categoryId: string) => void;
  onFocusChange?: (index: number) => void;
  sidebarWidth: StyleProp<ViewStyle>;
}

const CategorySidebar: React.FC<CategorySidebarProps> = ({
  title,
  categories,
  selectedId,
  onSelect,
  onFocusChange,
  sidebarWidth,
}) => {
  const listRef = useRef<FlatList<CategoryItem>>(null);
  const layout = useLandscapeLayout();

  const handleRowFocus = useCallback(
    (index: number) => {
      listRef.current?.scrollToIndex({
        index,
        animated: false,
        viewPosition: 0.5,
      });

      // onFocusChange?.(index);
    },
    [listRef, ],
  );

  const renderItem = useCallback(
    ({ item, index }: ListRenderItemInfo<CategoryItem>) => (
      <CategoryRow
        item={item}
        index={index}
        selected={selectedId === item.category_id}
        onSelect={onSelect}
        onFocusChange={handleRowFocus}
      />
    ),
    [selectedId, onSelect, handleRowFocus],
  );

  if (!layout.isTV) return <View style={{height:48, backgroundColor:colors.background}}><FlatList horizontal data={categories} keyExtractor={item=>String(item.category_id)} showsHorizontalScrollIndicator={false} contentContainerStyle={{paddingHorizontal:8,alignItems:'center',gap:6}} renderItem={({item})=><Pressable accessibilityRole="button" accessibilityState={{selected:selectedId===item.category_id}} onPress={()=>onSelect(item.category_id)} style={{paddingHorizontal:12,paddingVertical:8,borderRadius:16,backgroundColor:selectedId===item.category_id?colors.primaryDark:colors.backgroundCard}}><Text numberOfLines={1} style={{color:colors.text,fontSize:12,maxWidth:220}}>{item.category_name}</Text></Pressable>}/></View>;
  return (
    <View style={[sidebarWidth, styles.container, { height: layout.height }]}>
      <Text style={styles.title}>{title}</Text>

      <FlatList
        ref={listRef}
        data={categories}
        renderItem={renderItem}
        keyExtractor={item => String(item.category_id)}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator
        getItemLayout={(_, index) => ({
          length: ROW_HEIGHT,
          offset: ROW_HEIGHT * index,
          index,
        })}
        onScrollToIndexFailed={({ index }) => {
          const safeIndex = Math.min(
            Math.max(0, index),
            Math.max(0, categories.length - 1),
          );

          listRef.current?.scrollToOffset({
            offset: safeIndex * ROW_HEIGHT,
            animated: false,
          });
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    // width: 200,
    backgroundColor: colors.backgroundSecondary,
    borderRightWidth: 1,
    borderRightColor: colors.border,
    paddingVertical: spacing.md,
    marginBottom: spacing.xxl,
  },
  title: {
    ...typography.h3,
    color: colors.text,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.xs,
  },
  list: {
    paddingBottom: spacing.xxl,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    height: ROW_HEIGHT - 4,
    marginHorizontal: spacing.sm,
    marginVertical: 2,
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
    borderRadius: borderRadius.md,
    position: 'relative',
  },

  itemAccent: {
    position: 'absolute',
    left: 0,
    top: '20%',
    bottom: '20%',
    width: 4,
    borderRadius: 2,
    backgroundColor: colors.primary,
  },
  itemText: {
    ...typography.body,
    color: colors.textSecondary,
    flex: 1,
  },
  itemTextSelected: {
    color: colors.text,
    fontWeight: '600',
  },
  itemTextFocused: {
    color: colors.primaryLight,
  },
});

export default memo(CategorySidebar);
