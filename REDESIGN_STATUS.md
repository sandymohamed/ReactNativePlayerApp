# VeloTV 2.0 — consolidated revision 3

Based on mobile-refinement ZIP. Existing access, billing, provider, storage and API services retained.

- Shared mobile browsing navigation (stack-backed, not a nested tab navigator).
- Home unfinished-watch rails using stored positions, series hero fallback.
- Compact settings rows and explicit live layout descriptions; Grid default retained.
- Mobile embedded fullscreen opens existing Player route; embedded playback pauses when unfocused.
- Mobile seek touch target, dynamic window width, pending seek protection, episode series ID and debug alert fixes. TV seek and resume protection.
- Shared cards, buttons, detail hero and TV typography refinements.

Validation: TypeScript parser only; no full type check, Android build, or device testing. Stream seekability depends on source. Not a production release. Some screens retain prior layouts. Keep local signing files and do not merge until tested.

## Changed files relative to mobile-refinement
- `src/theme/typography.ts`
- `src/navigation/AppNavigator.tsx`
- `src/components/DetailHero.tsx`
- `src/components/MobileNavigation.tsx`
- `src/components/Card.tsx`
- `src/components/Button.tsx`
- `src/components/LiveEmbeddedPlayer.tsx`
- `src/screens/Player/TVPlayerScreen.tsx`
- `src/screens/Player/MobilePlayerScreen.tsx`
- `src/screens/Live/LiveScreen.tsx`
- `src/screens/Favorites/FavoriteScreen.tsx`
- `src/screens/Recent/RecentScreen.tsx`
- `src/screens/Search/SearchScreen.tsx`
- `src/screens/Main/MainScreen.tsx`
- `src/screens/Settings/SettingsScreen.tsx`
- `src/screens/Playlists/EditPlaylistScreen.tsx`
- `src/screens/Playlists/AddPlaylistScreen.tsx`
