export type Screen = {
  id: string;
  name: string;
  pairingCode: string | null;
  deviceToken: string | null;
  status: string;
  lastSeenAt: string | null;
  currentPlaylistId: string | null;
  playlistRevision: number;
  currentPlaylist?: { id: string; name: string } | null;
};

export type MediaAsset = {
  id: string;
  type: string;
  filename: string;
  mime: string;
  sizeBytes: number;
  durationMs: number | null;
  createdAt: string;
};

export type PlaylistItem = {
  id: string;
  mediaId: string;
  position: number;
  durationMs: number;
  media: MediaAsset;
};

export type Playlist = {
  id: string;
  name: string;
  items: PlaylistItem[];
  _count?: { screens: number };
  screens?: { id: string; name?: string }[];
};
