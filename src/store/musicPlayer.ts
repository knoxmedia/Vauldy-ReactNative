import { create } from "zustand";

export type MusicTrack = {
  mediaId: number;
  title: string;
  artist: string;
  albumTitle: string;
  albumId?: number;
  duration?: number;
  coverUri: string;
  playUri: string;
};

type EngineHandlers = {
  seekBy: (deltaSec: number) => Promise<void>;
  seekTo: (sec: number) => Promise<void>;
};

function trackFields(track: MusicTrack, session: number) {
  return {
    session: session + 1,
    failed: false,
    ended: false,
    mediaId: track.mediaId,
    title: track.title,
    artist: track.artist,
    albumTitle: track.albumTitle,
    coverUri: track.coverUri,
    playUri: track.playUri,
    duration: track.duration ?? 0,
  };
}

type MusicPlayerState = {
  active: boolean;
  session: number;
  failed: boolean;
  ended: boolean;
  fullscreen: boolean;
  lyricsExpanded: boolean;
  previewBarHidden: boolean;
  videoPausedMusic: boolean;
  wasPlayingBeforeVideo: boolean;
  queue: MusicTrack[];
  queueIndex: number;
  mediaId: number | null;
  title: string;
  artist: string;
  albumTitle: string;
  coverUri: string;
  playUri: string;
  playing: boolean;
  position: number;
  duration: number;
  handlers: EngineHandlers | null;
  registerHandlers: (handlers: EngineHandlers | null) => void;
  playQueue: (tracks: MusicTrack[], startIndex?: number) => void;
  playTrack: (track: MusicTrack, queue?: MusicTrack[]) => void;
  start: (track: MusicTrack) => void;
  stop: () => void;
  next: () => void;
  prev: () => void;
  onTrackEnded: () => void;
  setFullscreen: (fullscreen: boolean) => void;
  setLyricsExpanded: (expanded: boolean) => void;
  setPreviewBarHidden: (hidden: boolean) => void;
  pauseForVideo: () => void;
  resumeAfterVideo: () => void;
  toggle: () => void;
  seekBy: (deltaSec: number) => void;
  syncPlayback: (position: number, duration: number) => void;
  isBarVisible: () => boolean;
  canGoNext: () => boolean;
  canGoPrev: () => boolean;
};

export const useMusicPlayerStore = create<MusicPlayerState>((set, get) => ({
  active: false,
  session: 0,
  failed: false,
  ended: false,
  fullscreen: false,
  lyricsExpanded: false,
  previewBarHidden: false,
  videoPausedMusic: false,
  wasPlayingBeforeVideo: false,
  queue: [],
  queueIndex: 0,
  mediaId: null,
  title: "",
  artist: "",
  albumTitle: "",
  coverUri: "",
  playUri: "",
  playing: false,
  position: 0,
  duration: 0,
  handlers: null,

  registerHandlers: (handlers) => set({ handlers }),

  playQueue: (tracks, startIndex = 0) => {
    const queue = tracks.filter((track) => track.mediaId > 0);
    if (queue.length === 0) return;
    const idx = Math.max(0, Math.min(startIndex, queue.length - 1));
    const track = queue[idx]!;
    set({
      active: true,
      queue,
      queueIndex: idx,
      ...trackFields(track, get().session),
      playing: true,
      position: 0,
    });
  },

  playTrack: (track, queue) => {
    const tracks = (queue?.length ? queue : [track]).filter((t) => t.mediaId > 0);
    const index = tracks.findIndex((t) => t.mediaId === track.mediaId);
    if (index >= 0) get().playQueue(tracks, index);
  },

  start: (track) => {
    get().playTrack(track);
  },

  stop: () => {
    set({
      failed: false,
      ended: false,
      active: false,
      fullscreen: false,
      lyricsExpanded: false,
      previewBarHidden: false,
      videoPausedMusic: false,
      wasPlayingBeforeVideo: false,
      queue: [],
      queueIndex: 0,
      mediaId: null,
      title: "",
      artist: "",
      albumTitle: "",
      coverUri: "",
      playUri: "",
      playing: false,
      position: 0,
      duration: 0,
    });
  },

  next: () => {
    const { queue, queueIndex } = get();
    if (queue.length === 0 || queueIndex + 1 >= queue.length) return;
    const nextIndex = queueIndex + 1;
    const track = queue[nextIndex]!;
    set({
      queueIndex: nextIndex,
      ...trackFields(track, get().session),
      playing: true,
      position: 0,
    });
  },

  prev: () => {
    const { queue, queueIndex, position } = get();
    if (queue.length === 0) return;
    if (position > 3) {
      void get()
        .handlers?.seekTo(0)
        .catch(() => {});
      set({ position: 0, playing: true });
      return;
    }
    if (queueIndex <= 0) return;
    const prevIndex = queueIndex - 1;
    const track = queue[prevIndex]!;
    set({
      queueIndex: prevIndex,
      ...trackFields(track, get().session),
      playing: true,
      position: 0,
    });
  },

  onTrackEnded: () => {
    if (get().canGoNext()) get().next();
    else set({ playing: false, position: 0, ended: true });
  },

  setFullscreen: (fullscreen) => set({ fullscreen }),

  setLyricsExpanded: (lyricsExpanded) => set({ lyricsExpanded }),

  setPreviewBarHidden: (hidden) =>
    set({
      previewBarHidden: hidden,
      ...(hidden ? { lyricsExpanded: false } : {}),
    }),

  pauseForVideo: () => {
    const state = get();
    if (!state.active || state.videoPausedMusic) return;
    const wasPlaying = state.playing;
    set({
      videoPausedMusic: true,
      wasPlayingBeforeVideo: wasPlaying,
      lyricsExpanded: false,
      ...(wasPlaying ? { playing: false } : {}),
    });
  },

  resumeAfterVideo: () => {
    const state = get();
    if (!state.active || !state.videoPausedMusic) {
      set({ videoPausedMusic: false, wasPlayingBeforeVideo: false });
      return;
    }
    set({
      videoPausedMusic: false,
      wasPlayingBeforeVideo: false,
      playing: state.wasPlayingBeforeVideo && !state.failed && !state.ended,
    });
  },

  toggle: () => {
    const state = get();
    if (!state.active || state.videoPausedMusic) return;
    if (state.failed || state.ended) state.playQueue(state.queue, state.queueIndex);
    else set({ playing: !state.playing });
  },

  seekBy: (deltaSec) => {
    void get()
      .handlers?.seekBy(deltaSec)
      .catch(() => {});
  },

  syncPlayback: (position, duration) => set({ position, duration }),

  isBarVisible: () => {
    const state = get();
    return (
      state.active &&
      !state.fullscreen &&
      !state.previewBarHidden &&
      !state.videoPausedMusic &&
      state.mediaId !== null
    );
  },

  canGoNext: () => {
    const { queue, queueIndex } = get();
    return queue.length > 0 && queueIndex + 1 < queue.length;
  },

  canGoPrev: () => {
    const { queue, queueIndex, position } = get();
    return queue.length > 0 && (position > 3 || queueIndex > 0);
  },
}));
