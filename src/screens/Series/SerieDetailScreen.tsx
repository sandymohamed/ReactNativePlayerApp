import React, { useEffect, useState } from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import Card from '../../components/Card';
import DetailHero, { DetailAction } from '../../components/DetailHero';
import { useGlobalContext } from '../../context/GlobalContext';
import { useTVEventHandler } from '../../hooks/useTVEventHandler';
import type { SerieInfo } from '../../models/model';
import type { RootStackParamList } from '../../navigation/AppNavigator';
import { playlistSource } from '../../services/playlistSource';
import { getSeriesInfo } from '../../services/xtreamService';
import { colors, spacing, typography } from '../../theme';
import { fetchJson } from '../../utils/api';
import { deleterow, generateurl, insertData } from '../../utils/constants';

export default function SerieDetailScreen() {
  const navigation =
    useNavigation<
      NativeStackNavigationProp<RootStackParamList, 'SerieDetail'>
    >();
  const {
    params: { serie: routeSerie },
  } = useRoute<RouteProp<RootStackParamList, 'SerieDetail'>>();
  const { width } = useWindowDimensions();
  const { profile, changeSerie, listSerieFav, changeListSerieFav } =
    useGlobalContext();
  const [serie, setSerie] = useState<SerieInfo | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(
    'loading',
  );
  const [attempt, setAttempt] = useState(0);
  console.log('serie:', routeSerie, serie);

  const seriesId = String(routeSerie?.series_id ?? routeSerie?.stream_id ?? '');
  const directUrl =
    profile && playlistSource(profile)?.type === 'm3u'
      ? routeSerie?.direct_source
      : undefined;
  const favorite = listSerieFav.includes(seriesId);
  useTVEventHandler({
    onBack: () => {
      if (navigation.canGoBack()) navigation.goBack();
    },
  });

  useEffect(() => {
    setSerie(null);
    if (directUrl) {
      setStatus('ready');
      return;
    }
    if (!profile || !seriesId) {
      setStatus('error');
      return;
    }
    let current = true;
    setStatus('loading');
    const source = playlistSource(profile);
    const request =
      source?.type === 'xtream'
        ? getSeriesInfo(source, seriesId)
        : fetchJson<SerieInfo>(
            generateurl(
              `get_series_info&series_id=${encodeURIComponent(seriesId)}`,
              profile,
            ),
          );
    void request
      .then(data => {
        if (!current) return;
        if (!data?.info && !data?.episodes && !data?.seasons?.length) {
          setStatus('error');
          return;
        }
        const resolved =
          data.episodes && !data.sea
            ? {
                ...data,
                sea: Object.keys(data.episodes).sort(
                  (a, b) => Number(a) - Number(b),
                ),
              }
            : data;
        setSerie(resolved);
        setStatus('ready');
      })
      .catch(() => {
        if (current) setStatus('error');
      });
    return () => {
      current = false;
    };
  }, [profile, seriesId, directUrl, attempt]);

  function toggleFavorite() {
    if (!profile || !seriesId) return;
    if (favorite) {
      void deleterow(seriesId, 'serie', profile);
      changeListSerieFav(listSerieFav.filter(id => id !== seriesId));
    } else {
      void insertData(seriesId, 'serie', profile);
      changeListSerieFav([...listSerieFav, seriesId]);
    }
  }

  const info = { ...routeSerie, ...serie?.info };
  const backdrop = Array.isArray(info.backdrop_path)
    ? info.backdrop_path[0]
    : info.backdrop_path;
  const title = info.name || 'Series';
  const seasons = serie?.sea?.length
    ? serie.sea.map(number => ({
        number,
        count: serie.episodes?.[number]?.length ?? 0,
        cover: info.cover,
      }))
    : (serie?.seasons ?? []).map(season => ({
        number: String(season.season_number),
        count:
          serie?.episodes?.[String(season.season_number)]?.length ??
          season.episode_count ??
          0,
        cover: season.cover || info.cover,
      }));

  return (
    <DetailHero
      title={title}
      artwork={info.cover || info.stream_icon || backdrop}
      backdrop={backdrop}
      synopsis={info.plot}
      metadata={[
        info.genre,
        info.releaseDate,
        info.rating ? '★ ' + info.rating : undefined,
      ]}
      actions={
        <>
          {directUrl && (
            <DetailAction
              primary
              label="▶  Play"
              onPress={() => {
                changeSerie(null);
                navigation.navigate('Player', {
                  url: directUrl,
                  title,
                  type: 'serie',
                  streamId: seriesId,
                  seriesId,
                });
              }}
            />
          )}
          {profile && seriesId ? (
            <DetailAction
              label={
                favorite ? '♥  Remove from favorites' : '♡  Add to favorites'
              }
              onPress={toggleFavorite}
              selected={favorite}
            />
          ) : null}
        </>
      }>
      {status === 'loading' && (
        <Text style={styles.message}>Loading seasons…</Text>
      )}
      {status === 'error' && (
        <View style={styles.seasons}>
          <Text style={styles.message}>
            Could not load series details from this source.
          </Text>
          <View style={styles.retry}>
            <DetailAction
              label="Retry"
              onPress={() => setAttempt(value => value + 1)}
            />
          </View>
        </View>
      )}
      {status === 'ready' && !directUrl && !seasons.length && (
        <Text style={styles.message}>No seasons available.</Text>
      )}
      {seasons.length > 0 && (
        <View style={styles.seasons}>
          <Text accessibilityRole="header" style={styles.heading}>
            Seasons
          </Text>
          <FlatList
            horizontal
            data={seasons}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.seasonList}
            keyExtractor={item => item.number}
            renderItem={({ item }) => (
              <Card
                title={`Season ${item.number}`}
                subtitle={`${item.count} episodes`}
                image={item.cover}
                style={{ width: width >= 800 ? 210 : 170 }}
                onPress={() => {
                  changeSerie(serie);
                  navigation.navigate('Season', {
                    serie: serie || routeSerie,
                    season: {
                      season_number: Number(item.number),
                      id: item.number,
                    },
                    seriesId,
                  });
                }}
              />
            )}
          />
        </View>
      )}
    </DetailHero>
  );
}

const styles = StyleSheet.create({
  seasons: { gap: spacing.sm },
  retry: { alignSelf: 'flex-start' },
  heading: { ...typography.h2, color: colors.text },
  message: { ...typography.body, color: colors.textSecondary },
  seasonList: { gap: spacing.md, padding: spacing.sm },
});
