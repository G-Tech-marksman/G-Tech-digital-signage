export type Site = {
  id: string;
  name: string;
  notes: string;
  createdAt?: string;
  updatedAt?: string;
  screens?: Screen[];
  users?: { userId: string; user?: { id: string; name: string; email: string } }[];
  _count?: { screens: number; users?: number };
};

export type Screen = {
  id: string;
  name: string;
  siteId?: string | null;
  pairingCode: string | null;
  deviceToken: string | null;
  status: string;
  lastSeenAt: string | null;
  currentPlaylistId: string | null;
  playlistRevision: number;
  orientation?: "horizontal" | "vertical";
  currentPlaylist?: { id: string; name: string } | null;
  site?: { id: string; name: string } | null;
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
