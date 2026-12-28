import { Audio, ResizeMode, Video, type AVPlaybackStatus } from "expo-av";
import { useEffect, useRef } from "react";
import { AppState, StyleSheet, View } from "react-native";
import { playbackEnd, playbackStart, saveProgress } from "@/api/client";
import { useAuthStore } from "@/store/auth";
import { useMusicPlayerStore } from "@/store/musicPlayer";

const PROGRESS_SAVE_INTERVAL_MS = 30_000;

async function configureAudioSession() {
  try {
    await Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      staysActiveInBackground: true,
      playsInSilentModeIOS: true,
      shouldDuckAndroid: true,
      playThroughEarpieceAndroid: false,
    });
  } catch {
    /* ignore — best effort */
  }
}

export default function GlobalMusicEngine() {
  const uri = useMusicPlayerStore((s) => s.playUri);
  const mediaId = useMusicPlayerStore((s) => s.mediaId);
  const session = useMusicPlayerStore((s) => s.session);
  useEffect(() => {
    void configureAudioSession();
  }, []);
  if (!uri || !mediaId) return null;
  // Changing track or retrying creates exactly one native source and one progress timer.
  return <Track key={session} {...{ uri, mediaId, session }} />;
}

function Track({ uri, mediaId, session }: { uri: string; mediaId: number; session: number }) {
  const ref = useRef<Video>(null);
  const token = useRef(useAuthStore.getState().token);
  const playing = useMusicPlayerStore((s) => s.playing && !s.videoPausedMusic);
  const position = useRef(0);
  const lastSaved = useRef(0);
  const finished = useRef(false);

  useEffect(() => {
    const sameUser = () => token.current && token.current === useAuthStore.getState().token;
    if (!sameUser()) return;
    const { registerHandlers } = useMusicPlayerStore.getState();
    const seek = async (seconds: number, relative = false) => {
      const player = ref.current;
      const status = await player?.getStatusAsync();
      if (!player || !status?.isLoaded || !sameUser()) return;
      const desired = seconds * 1000 + (relative ? status.positionMillis : 0);
      await player.setPositionAsync(Math.max(0, Math.min(status.durationMillis ?? Infinity, desired)));
    };
    registerHandlers({ seekTo: (sec) => seek(sec), seekBy: (sec) => seek(sec, true) });
    void playbackStart(mediaId);
    const persist = () => {
      const value = Math.floor(position.current);
      if (!sameUser() || finished.current || value <= 0 || value === lastSaved.current) return;
      lastSaved.current = value;
      void saveProgress(mediaId, value).catch(() => {
        lastSaved.current = 0;
      });
    };
    const timer = setInterval(persist, PROGRESS_SAVE_INTERVAL_MS);
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") persist();
      else if (useMusicPlayerStore.getState().playing) void ref.current?.playAsync().catch(() => {});
    });
    return () => {
      registerHandlers(null);
      sub.remove();
      clearInterval(timer);
      persist();
      if (sameUser()) void playbackEnd(mediaId);
    };
  }, [mediaId]);

  function current() {
    const state = useMusicPlayerStore.getState();
    return (
      state.active &&
      state.session === session &&
      !finished.current &&
      token.current === useAuthStore.getState().token
    );
  }
  function fail() {
    if (current()) useMusicPlayerStore.setState({ playing: false, failed: true });
  }
  function onStatus(status: AVPlaybackStatus) {
    if (!current()) return;
    if (!status.isLoaded) {
      if (status.error) fail();
      return;
    }
    const state = useMusicPlayerStore.getState();
    position.current = status.positionMillis / 1000;
    state.syncPlayback(
      position.current,
      status.durationMillis ? status.durationMillis / 1000 : state.duration,
    );
    if (status.didJustFinish) {
      finished.current = true;
      void saveProgress(mediaId, Math.floor(position.current), true).catch(() => {});
      state.onTrackEnded();
    }
  }

  return (
    <View pointerEvents="none" style={styles.hidden} focusable={false} accessible={false}>
      <Video
        ref={ref}
        source={{ uri }}
        style={styles.audio}
        resizeMode={ResizeMode.CONTAIN}
        useNativeControls={false}
        shouldPlay={playing}
        progressUpdateIntervalMillis={500}
        focusable={false}
        accessible={false}
        onError={fail}
        onPlaybackStatusUpdate={onStatus}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  hidden: { width: 0, height: 0, opacity: 0, position: "absolute" },
  audio: { width: 0, height: 0 },
});
