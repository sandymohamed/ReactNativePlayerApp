import type {Playlist, StandalonePlaylist} from '../models/model';

/** Server playlists keep their provider identity for favorites and recent activity. */
export function playlistSource(profile: Playlist): StandalonePlaylist | undefined {
  if (profile.standalone) return profile.standalone;
  if (!profile.source_format) return undefined;
  return {
    id: String(profile.id),
    name: profile.profile_name,
    type: profile.source_format,
    ...(profile.source_format === 'm3u'
      ? {m3uUrl: profile.host}
      : {host: profile.host, username: profile.username, password: profile.password}),
    createdAt: Date.parse(profile.created_at),
    updatedAt: Date.parse(profile.updated_at),
    isActive: true,
  };
}
