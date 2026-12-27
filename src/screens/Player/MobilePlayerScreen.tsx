import {
  playbackErrorMessage,
  type NativePlaybackError,
} from '../../utils/playbackError';
import React, { useState, useRef, useEffect } from 'react';

import {
  View,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  ActivityIndicator,
  BackHandler,
} from 'react-native';

import {
  useNavigation,
  useRoute,
  StackActions,
} from '@react-navigation/native';

import Video from 'react-native-video';

import { colors } from '../../theme/colors';
import { spacing, borderRadius } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { useTVEventHandler } from '../../hooks/useTVEventHandler';
import { useGlobalContext } from '../../context/GlobalContext';
import { trackTestingEvent } from '../../services/testingManagement';
import { generateurlplayer, insertDatarecent } from '../../utils/constants';
import { Episode } from '../../models/model';
import {
  getSeriePositions,
  getVideoPositions,
  storeSeriePositions,
  storeVideoPositions,
} from '../../utils/storage';



// Android TV's native View dispatches focus events, which the base ViewProps omit.
const FocusableTimeline = View as React.ComponentType<
  React.ComponentProps<typeof View> & {
    onFocus?: () => void;
    onBlur?: () => void;
  }
>;

const PlayerScreen: React.FC = () => {
  const {width} = useWindowDimensions();
  const navigation = useNavigation();
  const route = useRoute();

  const { url, title, type, streamId, seriesId, resumeFromSaved } =
    route.params as any;


  const {
    profile,
    serie,
    changeSerie,
    changeListLiveRecent,
    changeListVodRecent,
    changeListSerieRecent,
    listLiveRecent,
    listVodRecent,
    listSerieRecent,
  } = useGlobalContext();

   // ------------------------------------------------------------
  // State
  // ------------------------------------------------------------

  const [paused, setPaused] = useState(false);
  const [showControls, setShowControls] = useState(true);

  const [loading, setLoading] = useState(true);
  const [buffering, setBuffering] = useState(false);

  const [error, setError] = useState<string | null>(null);

  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const [playbackRate, setPlaybackRate] = useState(1.0);

  // Interactive timeline state (VOD only)
  const [isSeeking, setIsSeeking] = useState(false);
  const [previewTime, setPreviewTime] = useState(0);
  const [seekTrackWidth, setSeekTrackWidth] = useState(0);

  const videoRef = useRef<any>(null);
  const resumePositionRef = useRef(0);
  const currentTimeRef = useRef(0);
  const durationRef = useRef(0);
  const playerLoadedRef = useRef(false);
  const restoringPositionRef = useRef(false);
  const pendingResumeTargetRef = useRef<number | null>(null);
  const resumeSeekStartedAtRef = useRef(0);
  const resumeHandledRef = useRef(false);
  const lastSaveTimeRef = useRef(0);
  const previewTimeRef = useRef(0);
  const isSeekingRef = useRef(false);
  const seekFocusRef = useRef(false);

  const controlsTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const tapTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const lastTapSide = useRef<'left' | 'center' | 'right' | null>(null);

  const lastTapTime = useRef(0);

  const [videoKey, setVideoKey] = useState(0);

  const isLive = type === 'live';


  // ------------------------------------------------------------
  // Controls timeout
  // ------------------------------------------------------------

  const clearControlsTimeout = () => {
    if (controlsTimeout.current) {
      clearTimeout(controlsTimeout.current);
      controlsTimeout.current = null;
    }
  };

  const showControlsTemporarily = () => {
    setShowControls(true);

    clearControlsTimeout();

    if (!paused && !isSeekingRef.current) {
      controlsTimeout.current = setTimeout(() => {
        setShowControls(false);
        controlsTimeout.current = null;
      }, 2500);
    }
  };

  // ------------------------------------------------------------
  // Back handler
  // ------------------------------------------------------------

  useEffect(() => {
    const backHandler = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        console.log(' [BACK TEST] from PlayerScreen');

        navigation.goBack();
        return true;
      },
    );

    return () => backHandler.remove();
  }, [navigation]);

  // ------------------------------------------------------------
  // Cleanup timers
  // ------------------------------------------------------------

  // useEffect(() => {
  //   return () => {
  //     clearControlsTimeout();

  //     if (tapTimeout.current) {
  //       clearTimeout(tapTimeout.current);
  //       tapTimeout.current = null;
  //     }
  //   };
  // }, []);

  useEffect(() => {
    return () => {
      clearControlsTimeout();

      if (tapTimeout.current) {
        clearTimeout(tapTimeout.current);
        tapTimeout.current = null;
      }

      saveCurrentPlaybackPosition(); //* ****************** */
    };
  }, []);
  // ------------------------------------------------------------
  // Recent tracking
  // ------------------------------------------------------------

  const recentRecorded = useRef<string | null>(null);

  useEffect(() => {
    if (
      !profile ||
      !streamId ||
      !type ||
      recentRecorded.current === String(streamId)
    ) {
      return;
    }

    const currentID = type === 'serie' ? seriesId : streamId;
    recentRecorded.current = String(streamId);

    if (!currentID) return;
    void insertDatarecent(currentID, type, profile);

    const add = (arr: string[]) => Array.from(new Set([currentID, ...arr]));
    if (type === 'live') {
      changeListLiveRecent(add(listLiveRecent || []));
    } else if (type === 'movie') {
      changeListVodRecent(add(listVodRecent || []));
    } else if (type === 'serie') {
      changeListSerieRecent(add(listSerieRecent || []));
    }
  }, [profile, streamId, type]);

  // ------------------------------------------------------------
  // Play / Pause
  // ------------------------------------------------------------

  const handlePlayPause = () => {
    setPaused(prev => !prev);
    showControlsTemporarily();
  };

  // ------------------------------------------------------------
  // Skip
  // ------------------------------------------------------------

  const handleSkipBackward = () => {
    if (isLive || !playerLoadedRef.current || !videoRef.current) return;

    const newTime = Math.max(0, currentTimeRef.current - 10);
    pendingResumeTargetRef.current = newTime;
    resumeSeekStartedAtRef.current = Date.now();
    videoRef.current.seek(newTime);
    currentTimeRef.current = newTime;
    setCurrentTime(newTime);
    showControlsTemporarily();
  };

  const handleSkipForward = () => {
    if (isLive || !playerLoadedRef.current || !videoRef.current) return;

    // Keep +10 usable even when the stream does not report its total duration.
    const nextTime = currentTimeRef.current + 10;
    const newTime = durationRef.current > 0
      ? Math.min(durationRef.current, nextTime)
      : nextTime;

    pendingResumeTargetRef.current = newTime;
    resumeSeekStartedAtRef.current = Date.now();
    videoRef.current.seek(newTime);
    currentTimeRef.current = newTime;
    setCurrentTime(newTime);
    showControlsTemporarily();
  };

  // ------------------------------------------------------------
  // Interactive timeline / seeking (VOD only)
  // ------------------------------------------------------------

  const beginSeeking = () => {
    if (isLive || durationRef.current <= 0) return;

    clearControlsTimeout();
    isSeekingRef.current = true;
    setIsSeeking(true);

    const startAt = currentTimeRef.current;
    previewTimeRef.current = startAt;
    setPreviewTime(startAt);
  };

  const updateSeekPreview = (nextTime: number) => {
    const total = durationRef.current || duration;
    if (isLive || total <= 0) return;

    const safeTime = Math.max(0, Math.min(total, nextTime));
    previewTimeRef.current = safeTime;
    setPreviewTime(safeTime);
  };

  const updateSeekFromTouch = (locationX: number) => {
    if (seekTrackWidth <= 0 || durationRef.current <= 0) return;
    const ratio = Math.max(0, Math.min(1, locationX / seekTrackWidth));
    updateSeekPreview(ratio * durationRef.current);
  };

  const commitSeek = () => {
    if (!isSeekingRef.current) return;

    const targetTime = Math.max(
      0,
      Math.min(durationRef.current || duration, previewTimeRef.current),
    );

    isSeekingRef.current = false;
    setIsSeeking(false);
    seekFocusRef.current = false;

    if (videoRef.current && Number.isFinite(targetTime)) {
      pendingResumeTargetRef.current = targetTime;
      resumeSeekStartedAtRef.current = Date.now();
      videoRef.current.seek(targetTime);
      currentTimeRef.current = targetTime;
      setCurrentTime(targetTime);
    }

    showControlsTemporarily();
  };

  // const handleRemoteSeek = (direction: 'left' | 'right') => {
  //   if (!seekFocusRef.current || isLive) return;

  //   if (!isSeekingRef.current) beginSeeking();

  //   // D-pad navigation moves the preview in small, precise increments.
  //   // OK confirms the selected point; it does not seek on every key press.
  //   const step = 5;
  //   updateSeekPreview(
  //     previewTimeRef.current + (direction === 'right' ? step : -step),
  //   );
  // };

  // ------------------------------------------------------------
  // Toggle controls
  // ------------------------------------------------------------

  const toggleControls = () => {
    if (showControls) {
      setShowControls(false);
      clearControlsTimeout();
    } else {
      showControlsTemporarily();
    }
  };

  // ------------------------------------------------------------
  // Double tap handling
  // ------------------------------------------------------------

  const handleVideoTap = (side: 'left' | 'center' | 'right') => {
    const now = Date.now();

    const DOUBLE_TAP_DELAY = 280;

    const isDoubleTap =
      lastTapSide.current === side &&
      now - lastTapTime.current < DOUBLE_TAP_DELAY;

    if (tapTimeout.current) {
      clearTimeout(tapTimeout.current);
      tapTimeout.current = null;
    }

    if (isDoubleTap) {
      lastTapSide.current = null;
      lastTapTime.current = 0;

      if (side === 'left') {
        handleSkipBackward();
        return;
      }

      if (side === 'right') {
        handleSkipForward();
        return;
      }

      toggleControls();
      return;
    }

    lastTapSide.current = side;
    lastTapTime.current = now;

    tapTimeout.current = setTimeout(() => {
      lastTapSide.current = null;
      lastTapTime.current = 0;
      tapTimeout.current = null;

      toggleControls();
    }, DOUBLE_TAP_DELAY);
  };

  // ------------------------------------------------------------
  // Speed
  // ------------------------------------------------------------

  const speedOptions = [0.5, 0.75, 1.0, 1.25, 1.5, 2.0];

  const handleSpeedChange = (rate: number) => {
    setPlaybackRate(rate);
    showControlsTemporarily();
  };

  // ------------------------------------------------------------
  // TV controls
  // ------------------------------------------------------------

  // useTVEventHandler({
  //   onPlayPause: () => {
  //     setPaused(prev => !prev);
  //     showControlsTemporarily();
  //   },

  //   onLeft: () => handleRemoteSeek('left'),
  //   onRight: () => handleRemoteSeek('right'),
  //   onSelect: () => {
  //     if (seekFocusRef.current && isSeekingRef.current) {
  //       commitSeek();
  //     }
  //   },

  //   onBack: () => {
  //     navigation.goBack();
  //   },
  // });

  // ------------------------------------------------------------
  // Series helpers
  // ------------------------------------------------------------

  // const getCurrentEpisode = (): Episode | null => {
  //   if (type !== 'serie' || !serie || !serie.epi) {
  //     return null;
  //   }

  //   return serie.epi;
  // };

  const getNextEpisode = (): Episode | null => {
    if (type !== 'serie' || !serie || !serie.episodes || !serie.epi) {
      return null;
    }

    const currentEpi = serie.epi;

    const currentSeason = String(currentEpi.season || '1');

    const currentEpisodeNum = Number(currentEpi.episode_num || 0);

    const seasonEpisodes = serie.episodes[currentSeason] || [];

    const currentIndex = seasonEpisodes.findIndex(
      (ep: Episode) => Number(ep.episode_num) === currentEpisodeNum,
    );

    if (currentIndex >= 0 && currentIndex < seasonEpisodes.length - 1) {
      return seasonEpisodes[currentIndex + 1];
    }

    // Try next season
    const seasons = serie.sea || [];

    const currentSeasonIndex = seasons.indexOf(currentSeason);

    if (currentSeasonIndex >= 0 && currentSeasonIndex < seasons.length - 1) {
      const nextSeason = seasons[currentSeasonIndex + 1];

      const nextSeasonEpisodes = serie.episodes[nextSeason] || [];

      if (nextSeasonEpisodes.length > 0) {
        return nextSeasonEpisodes[0];
      }
    }

    return null;
  };

  const getPreviousEpisode = (): Episode | null => {
    if (type !== 'serie' || !serie || !serie.episodes || !serie.epi) {
      return null;
    }

    const currentEpi = serie.epi;

    const currentSeason = String(currentEpi.season || '1');

    const currentEpisodeNum = Number(currentEpi.episode_num || 0);

    const seasonEpisodes = serie.episodes[currentSeason] || [];

    const currentIndex = seasonEpisodes.findIndex(
      (ep: Episode) => Number(ep.episode_num) === currentEpisodeNum,
    );

    if (currentIndex > 0) {
      return seasonEpisodes[currentIndex - 1];
    }

    // Try previous season
    const seasons = serie.sea || [];

    const currentSeasonIndex = seasons.indexOf(currentSeason);

    if (currentSeasonIndex > 0) {
      const prevSeason = seasons[currentSeasonIndex - 1];

      const prevSeasonEpisodes = serie.episodes[prevSeason] || [];

      if (prevSeasonEpisodes.length > 0) {
        return prevSeasonEpisodes[prevSeasonEpisodes.length - 1];
      }
    }

    return null;
  };

  // ------------------------------------------------------------
  // Next episode
  // ------------------------------------------------------------

  const handleNextEpisode = () => {
    if (!profile) {
      return;
    }

    const nextEpi = getNextEpisode();

    if (!nextEpi) {
      return;
    }

    const nextStreamId =
      nextEpi.id || nextEpi.stream_id || nextEpi.movie_data?.stream_id;

    if (!nextStreamId) {
      return;
    }

    const ext = nextEpi.container_extension || 'mp4';

    const nextUrl = generateurlplayer(
      'series',
      String(nextStreamId),
      ext,
      profile,
    );

    const nextTitle =
      nextEpi.title ||
      nextEpi.movie_data?.name ||
      `Episode ${nextEpi.episode_num}`;

    // Update serie context
    if (serie) {
      changeSerie({
        ...serie,
        epi: nextEpi,
      });
    }

    navigation.dispatch(
      StackActions.replace('Player', {
        url: nextUrl,
        title: nextTitle,
        type: 'serie',
        streamId: String(nextStreamId),
        seriesId,
      }),
    );
  };

  // ------------------------------------------------------------
  // Previous episode
  // ------------------------------------------------------------

  const handlePreviousEpisode = () => {
    if (!profile) {
      return;
    }

    const prevEpi = getPreviousEpisode();

    if (!prevEpi) {
      return;
    }

    const prevStreamId =
      prevEpi.id || prevEpi.stream_id || prevEpi.movie_data?.stream_id;

    if (!prevStreamId) {
      return;
    }

    const ext = prevEpi.container_extension || 'mp4';

    const prevUrl = generateurlplayer(
      'series',
      String(prevStreamId),
      ext,
      profile,
    );

    const prevTitle =
      prevEpi.title ||
      prevEpi.movie_data?.name ||
      `Episode ${prevEpi.episode_num}`;

    // Update serie context
    if (serie) {
      changeSerie({
        ...serie,
        epi: prevEpi,
      });
    }

    navigation.dispatch(
      StackActions.replace('Player', {
        url: prevUrl,
        title: prevTitle,
        type: 'serie',
        streamId: String(prevStreamId),
        seriesId,
      }),
    );
  };

  // ------------------------------------------------------------
  // Helpers
  // ------------------------------------------------------------

  const formatTime = (seconds: number) => {
    if (!Number.isFinite(seconds) || seconds < 0) return '--:--';

    const totalSeconds = Math.floor(seconds);
    const secs = String(totalSeconds % 60).padStart(2, '0');
    const totalMinutes = Math.floor(totalSeconds / 60);
    const mins = totalMinutes % 60;
    const hours = Math.floor(totalMinutes / 60);

    return hours > 0
      ? `${hours}:${String(mins).padStart(2, '0')}:${secs}`
      : `${totalMinutes}:${secs}`;
  };

  const updateKnownDuration = (value: unknown) => {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed <= 0) return;

    // Some HLS sources report a short/zero duration first, then the full one.
    const nextDuration = Math.max(durationRef.current, parsed);
    durationRef.current = nextDuration;
    setDuration(previous => Math.max(previous, nextDuration));
  };

  const hasNextEpisode = type === 'serie' && getNextEpisode() !== null;

  const hasPreviousEpisode = type === 'serie' && getPreviousEpisode() !== null;

  // ------------------------------------------------------------
  // restore playback position
  // ------------------------------------------------------------

  const restorePlaybackPosition = async () => {
    if (isLive || !streamId || resumeHandledRef.current) {
      return;
    }

    resumeHandledRef.current = true;

    if (resumeFromSaved === false) return;

    try {
      if (type === 'movie') {
        const positions = await getVideoPositions(profile);
        const saved = positions[String(streamId)];

        if (saved && Number.isFinite(saved.position)) {
          resumePositionRef.current = Math.max(0, saved.position);
          updateKnownDuration(saved.duration);
        }
      } else if (type === 'serie' && seriesId) {
        const positions = await getSeriePositions(profile);
        const saved = positions[String(seriesId)];

        // Restore only when the saved episode matches this episode.
        if (
          saved &&
          String(saved.episodeId) === String(streamId) &&
          Number.isFinite(saved.position)
        ) {
          resumePositionRef.current = Math.max(0, saved.position);
          updateKnownDuration(saved.duration);
        }
      }
    } catch (error) {}
  };

  // ------------------------------------------------------------
  // Save final playback position on unmount
  // ------------------------------------------------------------

  const saveCurrentPlaybackPosition = async () => {
    if (
      isLive ||
      !streamId ||
      !resumeHandledRef.current ||
      currentTimeRef.current <= 0
    ) {
      return;
    }

    try {
      const position = currentTimeRef.current;
      const duration = durationRef.current;

      if (type === 'movie') {
        const positions = await getVideoPositions(profile);

        await storeVideoPositions(
          {
            ...positions,
            [String(streamId)]: {
              position,
              duration,
              title,
            },
          },
          profile,
        );
      } else if (type === 'serie' && seriesId) {
        const positions = await getSeriePositions(profile);

        await storeSeriePositions(
          {
            ...positions,
            [String(seriesId)]: {
              episodeId: String(streamId),
              position,
              duration,
              title,
            },
          },
          profile,
        );
      }
    } catch (error) {}
  };

  // ------------------------------------------------------------
  // Video source
  // ------------------------------------------------------------

  const videoSource = {
    uri: url,
    ...(/\.m3u8(?:[?#]|$)/i.test(url) ? { type: 'm3u8' } : {}),
  };

  // ------------------------------------------------------------
  // Render
  // ------------------------------------------------------------

  return (
    <View style={styles.container}>
      {/* ======================================================
          VIDEO
      ====================================================== */}

      <Video
        key={videoKey}
        ref={videoRef}
        source={videoSource}
        style={styles.video}
        paused={paused}
        rate={playbackRate}
        resizeMode="contain"
        live={isLive}
        hlsConfig={{
          enableWorker: false,
          lowLatencyMode: isLive,
          backBufferLength: isLive ? 1 : 90,
          maxBufferLength: isLive ? 10 : 30,
          maxMaxBufferLength: isLive ? 20 : 60,
          maxBufferSize: isLive ? 10 * 1000 * 1000 : 60 * 1000 * 1000,
          maxBufferHole: 0.5,
          highBufferWatchdogPeriod: 2,
          nudgeOffset: 0.1,
          nudgeMaxRetry: 3,
          maxFragLoadingTimeOut: 20000,
          maxLoadingDelay: 4,
          minAutoBitrate: 0,
          maxStarvationDelay: 4,
        }}
        bufferConfig={{
          minBufferMs: isLive ? 1000 : 15000,
          maxBufferMs: isLive ? 10000 : 50000,
          bufferForPlaybackMs: isLive ? 1000 : 2500,
          bufferForPlaybackAfterRebufferMs: isLive ? 1000 : 5000,
        }}
        onLoad={async (data: { duration?: number; seekableDuration?: number }) => {
          playerLoadedRef.current = true;
          restoringPositionRef.current = true;
          setLoading(false);
          setBuffering(false);
          setError(null);
          void trackTestingEvent(type === 'live' ? 'live_playback_started' : type === 'movie' ? 'movie_playback_started' : 'episode_playback_started', { content_type: type });

          updateKnownDuration(data.duration);
          updateKnownDuration(data.seekableDuration);

          await restorePlaybackPosition();

          const savedPosition = Math.max(0, resumePositionRef.current);
          const knownDuration = durationRef.current;
          const canRestore = savedPosition > 2 &&
            (knownDuration <= 0 || savedPosition < knownDuration - 3);

          if (canRestore && videoRef.current) {
            videoRef.current.seek(savedPosition);
            pendingResumeTargetRef.current = savedPosition;
            resumeSeekStartedAtRef.current = Date.now();
            currentTimeRef.current = savedPosition;
            setCurrentTime(savedPosition);
          } else {
            pendingResumeTargetRef.current = null;
            currentTimeRef.current = 0;
            setCurrentTime(0);
          }

          // Ignore progress callbacks emitted while storage is being read and
          // the native seek is being applied, so they cannot overwrite resume time.
          requestAnimationFrame(() => {
            restoringPositionRef.current = false;
          });
        }}
        onLoadStart={() => {
          if (playerLoadedRef.current) resumePositionRef.current = currentTimeRef.current;
          playerLoadedRef.current = false;
          restoringPositionRef.current = false;
          setLoading(true);
          setBuffering(true);
        }}
        onBuffer={({ isBuffering }: { isBuffering: boolean }) => {
          setBuffering(isBuffering);

          if (!isBuffering) {
            setLoading(false);
          }
        }}
        onError={(event: NativePlaybackError) => {
          void trackTestingEvent('playback_error', { content_type: type });
          const message = playbackErrorMessage(event);
          setLoading(false);
          setBuffering(false);
          setError(message);
        }}
        onProgress={(data: {
          currentTime: number;
          seekableDuration?: number;
        }) => {
          if (!isLive) updateKnownDuration(data.seekableDuration);

          // Native progress may briefly report 0 while the saved seek is being
          // applied. Keep the saved position visible until playback catches up.
          const pendingResumeTarget = pendingResumeTargetRef.current;
          if (pendingResumeTarget != null && !restoringPositionRef.current) {
            if (Math.abs(data.currentTime - pendingResumeTarget) <= 2) {
              pendingResumeTargetRef.current = null;
            } else if (Date.now() - resumeSeekStartedAtRef.current > 7000) {
              // If the source rejected the seek, let the real player position win.
              pendingResumeTargetRef.current = null;
            }
          }

          const resumeSeekPending = pendingResumeTargetRef.current != null;
          if (!restoringPositionRef.current && !resumeSeekPending) {
            setCurrentTime(data.currentTime);
            currentTimeRef.current = data.currentTime;
          }

          // Wait until the saved position has been loaded; avoid saving the old
          // native position while the user is previewing a new seek target.
          if (
            isLive ||
            restoringPositionRef.current ||
            resumeSeekPending ||
            isSeekingRef.current ||
            !resumeHandledRef.current ||
            !streamId
          ) {
            return;
          }

          const now = Date.now();

          // Save at most once every 5 seconds.
          if (now - lastSaveTimeRef.current < 5000) {
            return;
          }

          lastSaveTimeRef.current = now;

          const position = data.currentTime;
          const savedDuration = durationRef.current;

          if (position <= 0) {
            return;
          }

          const savePosition = async () => {
            try {
              if (type === 'movie') {
                const positions = await getVideoPositions(profile);

                await storeVideoPositions(
                  {
                    ...positions,
                    [String(streamId)]: {
                      position,
                      duration: savedDuration,
                      title,
                    },
                  },
                  profile,
                );
              } else if (type === 'serie' && seriesId) {
                const positions = await getSeriePositions(profile);

                await storeSeriePositions(
                  {
                    ...positions,
                    [String(seriesId)]: {
                      episodeId: String(streamId),
                      position,
                      duration: savedDuration,
                      title,
                    },
                  },
                  profile,
                );
              }
            } catch (error) {}
          };

          void savePosition();
        }}
        onEnd={() => {
          void trackTestingEvent('playback_completed', { content_type: type });
          if (!isLive) {
            setPaused(true);
            setShowControls(true);

            if (hasNextEpisode) {
              setTimeout(() => {
                handleNextEpisode();
              }, 2000);
            }
          }
        }}
        /*
         * Important:
         * Disable native controls because we use our own
         * compact mobile controls.
         */
        controls={false}
        playInBackground={false}
        playWhenInactive={false}
        ignoreSilentSwitch="ignore"
        pictureInPicture={false}
      />

      {/* ======================================================
          SMALL LOADING INDICATOR
      ====================================================== */}

      {(loading || buffering) && (
        <View pointerEvents="none" style={styles.loadingIndicator}>
          <ActivityIndicator size="small" color={colors.primary} />
        </View>
      )}

      {/* ======================================================
          ERROR
      ====================================================== */}

      {error && (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Error: {error}</Text>

          <TouchableOpacity
            onPress={() => {
              setError(null);
              setLoading(true);
              setBuffering(true);
              setVideoKey(k => k + 1);
            }}
            style={styles.retryButton}>
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* ======================================================
          TAP AREA
      ====================================================== */}

      <View pointerEvents="box-none" style={styles.tapArea}>
        <TouchableOpacity
          style={styles.fullTapArea}
          activeOpacity={1}
          onPress={event => {
            const locationX = event.nativeEvent.locationX;

            if (locationX < width * 0.35) {
              handleVideoTap('left');
            } else if (locationX > width * 0.65) {
              handleVideoTap('right');
            } else {
              handleVideoTap('center');
            }
          }}
        />
      </View>

      {/* ======================================================
          CONTROLS
      ====================================================== */}

      {showControls && (
        <>
          {/* ==================================================
              TOP BAR
          ================================================== */}

          <View pointerEvents="box-none" style={styles.topBar}>
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              style={styles.backButton}
              hitSlop={{
                top: 8,
                bottom: 8,
                left: 8,
                right: 8,
              }}>
              <Text style={styles.backText}>←</Text>
            </TouchableOpacity>

            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>

            {isLive && (
              <View style={styles.liveBadge}>
                <View style={styles.liveDot} />

                <Text style={styles.liveBadgeText}>LIVE</Text>
              </View>
            )}
          </View>

          {/* ==================================================
              CENTER PLAY BUTTON
          ================================================== */}

          <TouchableOpacity
            onPress={handlePlayPause}
            style={styles.centerPlayButton}
            activeOpacity={0.8}>
            <Text style={styles.centerPlayText}>{paused ? '▶' : 'Ⅱ'}</Text>
          </TouchableOpacity>

          {/* ==================================================
              COMPACT BOTTOM CONTROLS
          ================================================== */}

          <View pointerEvents="box-none" style={styles.controlsWrapper}>
            {/* Small progress */}

            {!isLive && (
              <View style={styles.progressContainer}>
                <Text style={styles.timeText}>
                  {formatTime(isSeeking ? previewTime : currentTime)}
                </Text>

                <FocusableTimeline
                  focusable={durationRef.current > 0}
                  accessible
                  accessibilityRole="adjustable"
                  accessibilityLabel="Video timeline"
                  accessibilityValue={{
                    min: 0,
                    max: Math.floor(duration),
                    now: Math.floor(isSeeking ? previewTime : currentTime),
                  }}
                  style={[
                    styles.seekTouchArea,
                    isSeeking && styles.seekTouchAreaActive,
                  ]}
                  onLayout={event => {
                    setSeekTrackWidth(event.nativeEvent.layout.width);
                  }}
                  onFocus={() => {
                    seekFocusRef.current = true;
                    beginSeeking();
                  }}
                  onBlur={() => {
                    seekFocusRef.current = false;
                    if (isSeekingRef.current) commitSeek();
                  }}
                  onStartShouldSetResponder={() => !isLive && durationRef.current > 0}
                  onMoveShouldSetResponder={() => !isLive && durationRef.current > 0}
                  onResponderGrant={event => {
                    beginSeeking();
                    updateSeekFromTouch(event.nativeEvent.locationX);
                  }}
                  onResponderMove={event => {
                    updateSeekFromTouch(event.nativeEvent.locationX);
                  }}
                  onResponderRelease={event => {
                    updateSeekFromTouch(event.nativeEvent.locationX);
                    commitSeek();
                  }}
                  onResponderTerminate={() => {isSeekingRef.current = false; setIsSeeking(false); showControlsTemporarily();}}>
                  <View pointerEvents="none" style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${
                            duration > 0
                              ? Math.min(
                                  100,
                                  Math.max(
                                    0,
                                    ((isSeeking ? previewTime : currentTime) /
                                      duration) *
                                      100,
                                  ),
                                )
                              : 0
                          }%`,
                        },
                      ]}
                    />
                    <View
                      style={[
                        styles.progressThumb,
                        {
                          left: `${
                            duration > 0
                              ? Math.min(
                                  100,
                                  Math.max(
                                    0,
                                    ((isSeeking ? previewTime : currentTime) /
                                      duration) *
                                      100,
                                  ),
                                )
                              : 0
                          }%`,
                        },
                      ]}
                    />
                  </View>
                </FocusableTimeline>

                <View style={styles.timelineEndTime}>
                  <Text style={styles.remainingTimeText}>
                    {duration > 0
                      ? `−${formatTime(Math.max(0, duration - (isSeeking ? previewTime : currentTime)))}`
                      : '--:--'}
                  </Text>
                  <Text style={styles.totalTimeText}>
                    {duration > 0 ? `of ${formatTime(duration)}` : 'duration n/a'}
                  </Text>
                </View>
              </View>
            )}

            {/* Live indicator */}

            {isLive && (
              <View style={styles.liveProgressContainer}>
                <View style={styles.liveSmallBadge}>
                  <View style={styles.liveDot} />

                  <Text style={styles.liveSmallBadgeText}>LIVE</Text>
                </View>
              </View>
            )}

            {/* ==================================================
                COMPACT BUTTON ROW
            ================================================== */}

            <View style={styles.compactControlsRow}>
              {/* Previous episode */}

              {type === 'serie' && (
                <TouchableOpacity
                  onPress={handlePreviousEpisode}
                  disabled={!hasPreviousEpisode}
                  style={[
                    styles.compactButton,
                    !hasPreviousEpisode && styles.disabledButton,
                  ]}
                  activeOpacity={0.7}>
                  <Text style={styles.compactButtonText}>‹‹</Text>
                </TouchableOpacity>
              )}

              {/* Back 10 */}

              {!isLive && (
                <TouchableOpacity
                  onPress={handleSkipBackward}
                  style={styles.compactButton}
                  activeOpacity={0.7}>
                  <Text style={styles.compactButtonText}>−10</Text>
                </TouchableOpacity>
              )}

              {/* Play / Pause */}

              <TouchableOpacity
                onPress={handlePlayPause}
                style={styles.compactPlayButton}
                activeOpacity={0.8}>
                <Text style={styles.compactPlayText}>{paused ? '▶' : 'Ⅱ'}</Text>
              </TouchableOpacity>

              {/* Forward 10 */}

              {!isLive && (
                <TouchableOpacity
                  onPress={handleSkipForward}
                  style={styles.compactButton}
                  activeOpacity={0.7}>
                  <Text style={styles.compactButtonText}>+10</Text>
                </TouchableOpacity>
              )}

              {/* Next episode */}

              {type === 'serie' && (
                <TouchableOpacity
                  onPress={() => {
                    handleNextEpisode();
                  }}
                  disabled={!hasNextEpisode}
                  style={[
                    styles.compactButton,
                    !hasNextEpisode && styles.disabledButton,
                  ]}
                  activeOpacity={0.7}>
                  <Text style={styles.compactButtonText}>››</Text>
                </TouchableOpacity>
              )}

              {/* Speed */}

              {!isLive && (
                <View style={styles.speedSelector}>
                  {speedOptions.map(speed => (
                    <TouchableOpacity
                      key={speed}
                      onPress={() => handleSpeedChange(speed)}
                      style={[
                        styles.speedButton,
                        playbackRate === speed && styles.speedButtonActive,
                      ]}
                      activeOpacity={0.7}>
                      <Text
                        style={[
                          styles.speedButtonText,
                          playbackRate === speed &&
                            styles.speedButtonTextActive,
                        ]}>
                        {speed}x
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>
          </View>
        </>
      )}
    </View>
  );
};

// ============================================================
// STYLES
// ============================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },

  video: {
    ...StyleSheet.absoluteFillObject,
  },

  // ----------------------------------------------------------
  // Loading
  // ----------------------------------------------------------

  loadingIndicator: {
    position: 'absolute',

    top: '50%',
    left: '50%',

    width: 44,
    height: 44,

    marginLeft: -22,
    marginTop: -22,

    borderRadius: 22,

    backgroundColor: 'rgba(0,0,0,0.65)',

    justifyContent: 'center',
    alignItems: 'center',
  },

  // ----------------------------------------------------------
  // Tap area
  // ----------------------------------------------------------

  tapArea: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 5,
  },

  fullTapArea: {
    ...StyleSheet.absoluteFillObject,
  },

  // ----------------------------------------------------------
  // Top bar
  // ----------------------------------------------------------

  topBar: {
    position: 'absolute',

    top: 0,
    left: 0,
    right: 0,

    zIndex: 20,

    flexDirection: 'row',
    alignItems: 'center',

    paddingTop: spacing.lg,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,

    backgroundColor: 'rgba(0,0,0,0.50)',
  },

  backButton: {
    width: 36,
    height: 36,

    borderRadius: 18,

    backgroundColor: 'rgba(255,255,255,0.18)',

    justifyContent: 'center',
    alignItems: 'center',

    marginRight: spacing.sm,
  },

  backText: {
    fontSize: 20,
    color: '#fff',
  },

  title: {
    ...typography.body,

    color: '#fff',

    flex: 1,

    fontSize: 14,

    marginRight: spacing.sm,
  },

  // ----------------------------------------------------------
  // Live badge
  // ----------------------------------------------------------

  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',

    paddingHorizontal: 8,
    paddingVertical: 4,

    borderRadius: 10,

    backgroundColor: 'rgba(220,38,38,0.85)',
  },

  liveDot: {
    width: 6,
    height: 6,

    borderRadius: 3,

    backgroundColor: '#fff',

    marginRight: 5,
  },

  liveBadgeText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '700',
  },

  // ----------------------------------------------------------
  // Center play
  // ----------------------------------------------------------

  centerPlayButton: {
    position: 'absolute',

    top: '50%',
    left: '50%',

    zIndex: 15,

    width: 54,
    height: 54,

    marginLeft: -27,
    marginTop: -27,

    borderRadius: 27,

    backgroundColor: 'rgba(0,0,0,0.55)',

    justifyContent: 'center',
    alignItems: 'center',
  },

  centerPlayText: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '700',
  },

  // ----------------------------------------------------------
  // Bottom wrapper
  // ----------------------------------------------------------

  controlsWrapper: {
    position: 'absolute',

    left: 0,
    right: 0,
    bottom: 0,

    zIndex: 20,

    paddingHorizontal: 12,
    paddingBottom: 12,
    paddingTop: 8,

    backgroundColor: 'rgba(0,0,0,0.45)',
  },

  // ----------------------------------------------------------
  // Progress
  // ----------------------------------------------------------

  progressContainer: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    columnGap: 8,
  },

  seekTouchArea: {
    flex: 1,
    height: 34,
    justifyContent: 'center',
    paddingHorizontal: 2,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'transparent',
  },

  seekTouchAreaActive: {
    borderColor: colors.primary,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },

  timeText: {
    color: '#fff',
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    minWidth: 42,
    textAlign: 'left',
    opacity: 0.96,
  },

  timelineEndTime: {
    minWidth: 62,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },

  remainingTimeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },

  totalTimeText: {
    marginTop: 1,
    color: 'rgba(255,255,255,0.62)',
    fontSize: 9,
    fontVariant: ['tabular-nums'],
  },

  progressTrack: {
    width: '100%',
    height: 5,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.28)',
    justifyContent: 'center',
    overflow: 'visible',
  },

  progressFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },

  progressThumb: {
    position: 'absolute',
    top: '50%',
    width: 13,
    height: 13,
    marginLeft: -6.5,
    marginTop: -6.5,
    borderRadius: 7,
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: colors.primary,
  },

  // ----------------------------------------------------------
  // Live progress
  // ----------------------------------------------------------

  liveProgressContainer: {
    height: 22,

    justifyContent: 'center',

    marginBottom: 5,
  },

  liveSmallBadge: {
    alignSelf: 'center',

    flexDirection: 'row',
    alignItems: 'center',

    paddingHorizontal: 8,
    paddingVertical: 3,

    borderRadius: 10,

    backgroundColor: 'rgba(220,38,38,0.75)',
  },

  liveSmallBadgeText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '700',
  },

  // ----------------------------------------------------------
  // Compact controls
  // ----------------------------------------------------------

  compactControlsRow: {
    minHeight: 42,

    flexDirection: 'row',

    alignItems: 'center',
    justifyContent: 'center',

    gap: 6,

    flexWrap: 'wrap',
  },

  compactButton: {
    minWidth: 40,
    height: 34,

    paddingHorizontal: 9,

    borderRadius: 17,

    backgroundColor: 'rgba(0,0,0,0.68)',

    justifyContent: 'center',
    alignItems: 'center',
  },

  compactButtonText: {
    color: '#fff',

    fontSize: 12,

    fontWeight: '600',
  },

  compactPlayButton: {
    width: 42,
    height: 42,

    borderRadius: 21,

    backgroundColor: colors.primary,

    justifyContent: 'center',
    alignItems: 'center',
  },

  compactPlayText: {
    color: '#fff',

    fontSize: 17,

    fontWeight: '700',
  },

  disabledButton: {
    opacity: 0.3,
  },

  // ----------------------------------------------------------
  // Speed
  // ----------------------------------------------------------

  speedSelector: {
    flexDirection: 'row',

    alignItems: 'center',

    marginLeft: 3,

    gap: 3,
  },

  speedButton: {
    minWidth: 34,
    height: 30,

    paddingHorizontal: 5,

    borderRadius: 7,

    backgroundColor: 'rgba(255,255,255,0.12)',

    justifyContent: 'center',
    alignItems: 'center',
  },

  speedButtonActive: {
    backgroundColor: colors.primary,
  },

  speedButtonText: {
    color: '#ddd',

    fontSize: 9,

    fontWeight: '500',
  },

  speedButtonTextActive: {
    color: '#fff',

    fontWeight: '700',
  },

  // ----------------------------------------------------------
  // Error
  // ----------------------------------------------------------

  errorContainer: {
    position: 'absolute',

    top: '50%',
    left: spacing.md,
    right: spacing.md,

    zIndex: 50,

    transform: [
      {
        translateY: -50,
      },
    ],

    backgroundColor: 'rgba(0,0,0,0.85)',

    padding: spacing.lg,

    borderRadius: borderRadius.md,

    alignItems: 'center',
  },

  errorText: {
    ...typography.body,

    color: colors.error,

    marginBottom: spacing.md,

    textAlign: 'center',
  },

  retryButton: {
    backgroundColor: colors.primary,

    paddingHorizontal: spacing.lg,

    paddingVertical: spacing.sm,

    borderRadius: borderRadius.sm,

    marginTop: spacing.sm,
  },

  retryButtonText: {
    ...typography.body,

    color: '#fff',

    fontWeight: '600',
  },
});

export default PlayerScreen;