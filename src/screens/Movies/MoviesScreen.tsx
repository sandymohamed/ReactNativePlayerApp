// src/screens/MoviesScreen.tsx
import React, { useState, useMemo, useCallback, useRef } from 'react';

import {
  View,
  StyleSheet,
  Text,
  FlatList,
  BackHandler,
  Platform,
  TVFocusGuideView,
} from 'react-native';

import {
  useNavigation,
  useFocusEffect,
  useIsFocused,
} from '@react-navigation/native';

import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';

import { useGlobalContext } from '../../context/GlobalContext';
import { trackTestingEvent } from '../../services/testingManagement';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { typography } from '../../theme/typography';

import Card from '../../components/Card';
import CategorySidebar, {
  type CategoryItem,
} from '../../components/CategorySidebar';

import { useLandscapeLayout } from '../../utils/layout';
import { RootStackParamList } from '../../navigation/AppNavigator';
import { Stream } from '../../models/model';
import BackButton from '../../components/BackButton';

type MoviesScreenNavigationProp = NativeStackNavigationProp<
  RootStackParamList,
  'Movies'
>;

// type FocusZone = 'sidebar' | 'grid';

const MoviesScreen: React.FC = () => {
  useFocusEffect(useCallback(() => {
    void trackTestingEvent('movies_category_opened');
    return undefined;
  }, []));
  const navigation = useNavigation<MoviesScreenNavigationProp>();
  const isScreenFocused = useIsFocused();

  const { profile, listVod, listVodFav, listVodRecent, catVod } =
    useGlobalContext();

  const layout = useLandscapeLayout();
  const [tvBodyHeight, setTVBodyHeight] = useState(0);

  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  // // // const [focusZone, setFocusZone] = useState<FocusZone>('grid');

  const navigatingToMovieRef = useRef(false);

  // Categories
  const categories: CategoryItem[] = useMemo(() => {
    const raw = (catVod || []) as {
      category_id?: string;
      category_name?: string;
    }[];

    return raw.map(category => ({
      category_id: String(category.category_id ?? ''),
      category_name: String(category.category_name ?? ''),
    }));
  }, [catVod]);

  const selectedCategoryId =
    selectedCategory ?? categories[0]?.category_id ?? '0';

  // Filter movies
  const filteredList = useMemo(() => {
    if (!listVod.length) {
      return [];
    }

    if (selectedCategoryId === '0' || selectedCategoryId === '') {
      return listVod;
    }

    if (selectedCategoryId === '-1') {
      return listVod.filter(movie =>
        (listVodFav || []).includes(String(movie.stream_id)),
      );
    }

    if (selectedCategoryId === '-2') {
      return listVod.filter(movie =>
        (listVodRecent || []).includes(String(movie.stream_id)),
      );
    }

    return listVod.filter(
      movie => String(movie.category_id) === selectedCategoryId,
    );
  }, [listVod, listVodFav, listVodRecent, selectedCategoryId]);

  // Reset navigation guard when returning to Movies
  useFocusEffect(
    useCallback(() => {
      navigatingToMovieRef.current = false;
    }, []),
  );

  // Handle hardware / TV Back
  // useEffect(() => {
  //   if (!isScreenFocused) {
  //     return;
  //   }

  //   const subscription = BackHandler.addEventListener(
  //     'hardwareBackPress',
  //     () => {
  //               console.log(" [BACK TEST] from MoviesScreeen")

  //       if (!isScreenFocused) {
  //         return false;
  //       }

  //       if (navigation.canGoBack()) {
  //         navigation.goBack();
  //       } else {
  //         navigation.navigate('Main');
  //       }

  //       return true;
  //     },
  //   );

  //   return () => subscription.remove();
  // }, [isScreenFocused, navigation]);

  useFocusEffect(
    useCallback(() => {
      const onBackPress = () => {
        console.log('🎯 [SUCCESS] BACK PRESSED INSIDE MOVIES SCREEN');

        if (navigation.canGoBack()) {
          navigation.goBack();
        } else {
          navigation.navigate('Main');
        }
        return true;
      };

      // إعداد المستمع
      BackHandler.addEventListener('hardwareBackPress', onBackPress);

      // تنظيف المستمع عند الخروج
      return () =>
        BackHandler.removeEventListener('hardwareBackPress', onBackPress);
    }, [navigation]),
  );

  // Change category
  const handleCategorySelect = useCallback((categoryId: string) => {
    setSelectedCategory(categoryId);
  }, []);

  // Focus zone handlers
  // const handleSidebarFocus = useCallback(() => {
  //   // setFocusZone(current => (current === 'sidebar' ? current : 'sidebar'));
  // }, []);

  // const handleGridFocus = useCallback(() => {
  //   // setFocusZone(current => (current === 'grid' ? current : 'grid'));
  // }, []);

  // Open movie
  const handleMoviePress = useCallback(
    (movie: Stream) => {
      if (!movie || navigatingToMovieRef.current) {
        return;
      }

      navigatingToMovieRef.current = true;

      navigation.navigate('MovieDetail', { movie });
    },
    [navigation],
  );

  // Grid layout
  const numColumns = layout.numColumns;
  const cardWidth = layout.cardWidth;
  const sidebarWidth = layout.sidebarWidth;
  const gridGap = layout.gridGap;

  const cardStyle = useMemo(
    () => ({ width: cardWidth, margin: layout.isTV ? spacing.xs : 0 }),
    [cardWidth, layout.isTV],
  );
  // Render movie
  const renderItem = useCallback(
    ({ item }: { item: Stream }) => (
      <Card
        title={item.name}
        image={item?.cover ?? item?.stream_icon}
        style={cardStyle}
        onPress={() => handleMoviePress(item)}
      />
    ),
    [cardStyle, handleMoviePress],
  );

  if (!profile) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>No profile.</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <LinearGradient colors={colors.gradients.dark} style={styles.background}>
        <View
          style={[
            styles.header,
            {
              paddingTop: layout.isTV ? spacing.lg : spacing.sm,
              paddingBottom: layout.isTV ? spacing.sm : spacing.xs,
            },
          ]}>
          <View
            style={[styles.headerTitle, { gap: layout.isTV ? spacing.md : 1 }]}>
            <BackButton />
            <Text style={styles.title}>Movies</Text>
          </View>

          <Text style={styles.subtitle}>
            {filteredList.length} movie
            {filteredList.length !== 1 ? 's' : ''}
          </Text>
        </View>

        <View
          style={[styles.body, !layout.isTV && {flexDirection: 'column'}]}
          onLayout={layout.isTV ? event => {
            const height = event.nativeEvent.layout.height;
            setTVBodyHeight(previous => previous === height ? previous : height);
          } : undefined}>
          <View style={layout.isTV ? [styles.sidebar, {width: sidebarWidth}] : styles.mobileSidebar}>
          <CategorySidebar
            title="Categories"
            categories={categories}
            selectedId={selectedCategoryId}
            onSelect={handleCategorySelect}
            // onFocusChange={handleSidebarFocus}
            sidebarWidth={{ width: sidebarWidth }}
          />
          </View>

          <View
            style={[
              styles.content,
              layout.isTV && [styles.tvContent, {width: layout.contentWidth, height: tvBodyHeight}],
            ]}>
            {(!layout.isTV || tvBodyHeight > 0) && (
            <TVFocusGuideView
              autoFocus={layout.isTV}
              style={layout.isTV ? [styles.tvFocusGuide, {width: layout.contentWidth, height: tvBodyHeight}] : styles.focusGuide}>
              <FlatList
                style={layout.isTV ? [styles.tvGridList, {width: layout.contentWidth, height: tvBodyHeight}] : styles.gridList}
                data={filteredList}
                renderItem={renderItem}
                keyExtractor={item => String(item.stream_id)}
                numColumns={numColumns}
                contentContainerStyle={layout.isTV ? [styles.list, {paddingHorizontal: spacing.xs}] : styles.list}
                columnWrapperStyle={
                  numColumns > 1 ? { gap: gridGap } : undefined
                }
                key={numColumns}
                initialNumToRender={numColumns * 4}
                maxToRenderPerBatch={numColumns * 3}
                windowSize={7}
                removeClippedSubviews={false}
              />
            </TVFocusGuideView>
            )}
          </View>
        </View>
      </LinearGradient>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  background: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
  },
  loadingText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    zIndex: 1,
    backgroundColor: colors.background,
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xs,
  },
  headerTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    ...typography.h1,
    color: colors.text,
  },
  subtitle: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  body: {
    flex: 1,
    flexDirection: 'row',
    minHeight: 0,
    overflow: 'hidden',
    padding: 0,
  },
  sidebar: {
    flexShrink: 0,
    minHeight: 0,
    overflow: 'hidden',
  },
  mobileSidebar: {
    flexShrink: 0,
  },
  content: {
    flex: 1,
    minHeight: 0,
    minWidth: 0,
    overflow: 'hidden',
    padding: 0,
  },
  tvContent: {
    flex: 0,
    flexShrink: 0,
    alignSelf: 'flex-start',
    overflow: 'visible',
  },
  tvFocusGuide: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  tvGridList: {
    flexGrow: 0,
    flexShrink: 0,
  },
  focusGuide: {
    width: '100%',
    padding: 0,
    flex: 1,
    minHeight: 0,
    overflow: 'hidden',
  },
  gridList: {
    flex: 1,
    width: '100%',
    minHeight: 0,
  },
  list: {
    width: '100%',
    paddingBottom: spacing.xxl,
  },
});

export default MoviesScreen;
