import React, { useCallback } from 'react';
import { BackHandler } from 'react-native';
import {
  useFocusEffect,
  useNavigation,
  useRoute,
} from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import DetailHero, { DetailAction } from '../../components/DetailHero';
import { useGlobalContext } from '../../context/GlobalContext';
import type { RootStackParamList } from '../../navigation/AppNavigator';
import {
  deleterow,
  generateurlplayer,
  insertData,
} from '../../utils/constants';

export default function MovieDetailScreen() {
  const navigation =
    useNavigation<
      NativeStackNavigationProp<RootStackParamList, 'MovieDetail'>
    >();
  const {
    params: { movie },
  } = useRoute<RouteProp<RootStackParamList, 'MovieDetail'>>();
  const { profile, listVodFav, changeListVodFav } = useGlobalContext();
  const streamId = String(
    movie?.stream_id ?? movie?.movie_data?.stream_id ?? '',
  );
  const favorite = listVodFav.includes(streamId);
  const info = { ...movie, ...movie?.movie_data, ...movie?.info };
  const title = info.name || 'Movie';

  console.log('movie', movie);
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (!navigation.canGoBack()) return false;
        navigation.goBack();
        return true;
      });
      return () => sub.remove();
    }, [navigation]),
  );

  function toggleFavorite() {
    if (!profile || !streamId) return;
    if (favorite) {
      void deleterow(streamId, 'movie', profile);
      changeListVodFav(listVodFav.filter(id => id !== streamId));
    } else {
      void insertData(streamId, 'movie', profile);
      changeListVodFav([...listVodFav, streamId]);
    }
  }

  function play() {
    if (!profile || !streamId) return;
    const url = generateurlplayer(
      'movie',
      streamId,
      info.container_extension || 'mp4',
      profile,
    );
    navigation.navigate('Player', { url, title, type: 'movie', streamId });
  }

  return (
    <DetailHero
      title={title}
      artwork={info.cover || info.stream_icon}
      synopsis={info.plot}
      metadata={[
        info.genre,
        info.releaseDate,
        info.rating ? '★ ' + info.rating : undefined,
        info.duration,
      ]}
      actions={
        profile && streamId ? (
          <>
            <DetailAction label="▶  Play" onPress={play} primary />
            <DetailAction
              label={
                favorite ? '♥  Remove from favorites' : '♡  Add to favorites'
              }
              onPress={toggleFavorite}
              selected={favorite}
            />
          </>
        ) : null
      }
    />
  );
}
