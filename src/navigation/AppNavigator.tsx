import React, { useCallback } from 'react';
import { ActivityIndicator, BackHandler, View, Platform } from 'react-native';
import {
  NavigationContainer,
  useFocusEffect,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import MainScreen from '../screens/Main/MainScreen';
import MoviesScreen from '../screens/Movies/MoviesScreen';
import MovieDetailScreen from '../screens/Movies/MovieDetailScreen';
import SeriesScreen from '../screens/Series/SeriesScreen';
import SerieDetailScreen from '../screens/Series/SerieDetailScreen';
import LiveScreen from '../screens/Live/LiveScreen';
import PlayerScreen from '../screens/Player/PlayerScreen';
import SeasonScreen from '../screens/Series/SeasonScreen';
import SearchScreen from '../screens/Search/SearchScreen';
import FavoriteScreen from '../screens/Favorites/FavoriteScreen';
import RecentScreen from '../screens/Recent/RecentScreen';
import SettingsScreen from '../screens/Settings/SettingsScreen';
import PlaylistManagerScreen from '../screens/Playlists/PlaylistManagerScreen';
import AddPlaylistScreen from '../screens/Playlists/AddPlaylistScreen';
import EditPlaylistScreen from '../screens/Playlists/EditPlaylistScreen';
import DeviceInfoScreen from '../screens/DeviceInfo/DeviceInfoScreen';
import TestingFeedbackScreen from '../screens/Testing/TestingFeedbackScreen';

import type { SerieInfo, StandalonePlaylist } from '../models/model';
import { useGlobalContext } from '../context/GlobalContext';
import { colors } from '../theme';
import MobileNavigation, {BrowseRoute} from '../components/MobileNavigation';
import { playlistKey } from '../services/playlistCatalog';

export type RootStackParamList = {
  Main: undefined;
  Movies: { categoryId?: string };
  MovieDetail: { movie: any };
  Series: { categoryId?: string };
  SerieDetail: { serie: any };
  Live: { categoryId?: string; channelIndex?: number };
  Player: {
    url: string;
    title: string;
    type: 'live' | 'movie' | 'serie';
    streamId?: string;
    seriesId?: string;
    resumeFromSaved?: boolean;
  };
  Search: undefined;
  Favorite: undefined;
  Recent: undefined;
  Settings: undefined;
  DeviceInfo: undefined;
  TestingFeedback: undefined;
  Season: {
    serie: SerieInfo;
    season: { season_number: number; id: string };
    seriesId: string;
  };
  PlaylistManager: undefined;
  AddPlaylist: undefined;
  EditPlaylist: { playlist: StandalonePlaylist };
};

const Stack = createNativeStackNavigator<RootStackParamList>();

const MainScreenWithBackBlock = () => {
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener(
        'hardwareBackPress',
        () => true,
      );

      return () => subscription.remove();
    }, []),
  );

  return <MainScreen />;
};

// Keep the existing stack and playlist-scoped access rules. The mobile bar
// is shared by the primary browsing routes, not by playback or detail screens.
function withMobileNavigation(Screen: React.ComponentType<any>, active: BrowseRoute) {
  return function BrowseScreen(props: any) {
    const {profile} = useGlobalContext();
    if (Platform.isTV) return <Screen {...props}/>;
    return <View style={{flex: 1, backgroundColor: colors.background}}>
      <View style={{flex: 1}}><Screen {...props}/></View>
      <MobileNavigation active={active} onNavigate={route => {
        if (route === active) return;
        if (!profile && route !== 'Main' && route !== 'Settings') {
          props.navigation.navigate('PlaylistManager');
          return;
        }
        props.navigation.navigate(route);
      }}/>
    </View>;
  };
}
const MobileMain = withMobileNavigation(MainScreenWithBackBlock, 'Main');
const MobileLive = withMobileNavigation(LiveScreen, 'Live');
const MobileSearch = withMobileNavigation(SearchScreen, 'Search');
const MobileFavorite = withMobileNavigation(FavoriteScreen, 'Favorite');
const MobileSettings = withMobileNavigation(SettingsScreen, 'Settings');
const AppNavigator = () => {


  const { isAppReady, profile, access } = useGlobalContext();

  if (!isAppReady) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: 'center',
          backgroundColor: colors.background,
        }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const hasAccess = access?.hasAccess === true;

  return (
    <NavigationContainer>
      <Stack.Navigator
        key={hasAccess ? 'unlocked' : 'locked'}
        initialRouteName={hasAccess ? 'Main' : 'DeviceInfo'}
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
          orientation: Platform.isTV ? 'landscape' : 'portrait',
          statusBarHidden: Platform.isTV,
          contentStyle: { backgroundColor: colors.background },
        }}>
        {!hasAccess ? (
          <Stack.Screen
            name="DeviceInfo"
            component={DeviceInfoScreen}
          />
        ) : (
          <>
            <Stack.Screen
              name="Main"
              component={MobileMain}
              options={{ orientation: Platform.isTV ? 'landscape' : 'portrait', statusBarHidden: Platform.isTV }}
            />
            <Stack.Screen
              name="DeviceInfo"
              component={DeviceInfoScreen}
            />
            <Stack.Screen name="TestingFeedback" component={TestingFeedbackScreen} />
            <Stack.Screen
              name="PlaylistManager"
              component={PlaylistManagerScreen}
            />
            <Stack.Screen
              name="AddPlaylist"
              component={AddPlaylistScreen}
            />
            <Stack.Screen
              name="EditPlaylist"
              component={EditPlaylistScreen}
            />
            <Stack.Screen
              name="Settings"
              component={MobileSettings}
            />

            {profile && (
              <Stack.Group
                navigationKey={playlistKey(profile)}>
                <Stack.Screen
                  name="Movies"
                  component={MoviesScreen}
                />
                <Stack.Screen
                  name="MovieDetail"
                  component={MovieDetailScreen}
                  options={{ orientation: Platform.isTV ? 'landscape' : 'portrait', statusBarHidden: Platform.isTV }}
                />
                <Stack.Screen
                  name="Series"
                  component={SeriesScreen}
                />
                <Stack.Screen
                  name="SerieDetail"
                  component={SerieDetailScreen}
                  options={{ orientation: Platform.isTV ? 'landscape' : 'portrait', statusBarHidden: Platform.isTV }}
                />
                <Stack.Screen
                  name="Live"
                  component={MobileLive}
                />
                <Stack.Screen
                  name="Player"
                  component={PlayerScreen}
                  options={{orientation: 'landscape', statusBarHidden: true}}
                />
                <Stack.Screen
                  name="Search"
                  component={MobileSearch}
                />
                <Stack.Screen
                  name="Favorite"
                  component={MobileFavorite}
                />
                <Stack.Screen
                  name="Recent"
                  component={RecentScreen}
                />
                <Stack.Screen
                  name="Season"
                  component={SeasonScreen}
                />
              </Stack.Group>
            )}
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};

export default AppNavigator;