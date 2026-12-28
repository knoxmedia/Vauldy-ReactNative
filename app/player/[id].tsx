import { Ionicons } from "@expo/vector-icons";
import { ResizeMode, Video, type AVPlaybackStatus } from "expo-av";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  checkPlaybackAccess,
  fetchMediaDetail,
  fetchPlaybackPlan,
  forbidden,
  playbackEnd,
  playbackStart,
  saveProgress,
} from "@/api/client";
import { colors } from "@/constants/theme";
import EmptyState from "@/components/EmptyState";
import LoadingState from "@/components/LoadingState";
import { useT, type MessageKey } from "@/i18n";
import { mediaPlaySrc, withAccessToken } from "@/lib/mediaUrl";
import { useAuthStore } from "@/store/auth";
import { useMusicPlayerStore } from "@/store/musicPlayer";

export default function PlayerScreen() {
  const { id, position } = useLocalSearchParams<{ id: string; position?: string }>();
  const mediaId = Number(id);
  const t = useT();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const video = useRef<Video>(null);
  const [uri, setUri] = useState("");
  const [attempt, retry] = useState(0);
  const [error, setError] = useState<MessageKey>();
  const last = useRef(0);
  const finished = useRef(false);
  useEffect(() => {
    useMusicPlayerStore.getState().pauseForVideo();
    return () => useMusicPlayerStore.getState().resumeAfterVideo();
  }, []);
  useEffect(() => {
    const token = useAuthStore.getState().token;
    let live = true,
      started = false;
    const current = () => live && token === useAuthStore.getState().token;
    setError(undefined);
    setUri("");
    (async () => {
      if (!(await checkPlaybackAccess())) {
        if (current()) setError("error.forbidden");
        return;
      }
      if (!current()) return;
      const item = await fetchMediaDetail(mediaId);
      if (!current()) return;
      if (item.file_type !== "video") throw new Error("video");
      const plan = await fetchPlaybackPlan(mediaId);
      if (!current()) return;
      started = true;
      void playbackStart(mediaId);
      setUri(
        plan.hls_master
          ? withAccessToken(plan.hls_master)
          : plan.fallback
            ? withAccessToken(plan.fallback)
            : mediaPlaySrc(mediaId),
      );
    })().catch((e) => {
      if (current()) setError(forbidden(e) ? "error.forbidden" : "player.error");
    });
    return () => {
      live = false;
      if (!started || token !== useAuthStore.getState().token) return;
      if (last.current > 0 && !finished.current)
        void saveProgress(mediaId, Math.floor(last.current)).catch(() => {});
      void playbackEnd(mediaId);
    };
  }, [mediaId, attempt]);
  const onLoad = async (status: AVPlaybackStatus) => {
    if (!status.isLoaded || !video.current) return;
    const seek = Math.round((last.current || Number(position)) * 1000);
    const ref = video.current;
    try {
      if (seek > 0 && (!status.durationMillis || seek < status.durationMillis))
        await ref.playFromPositionAsync(seek);
      else await ref.playAsync();
    } catch {
      if (video.current === ref) await ref.playAsync().catch(() => setError("player.error"));
    }
  };
  const onStatus = (status: AVPlaybackStatus) => {
    if (!status.isLoaded) {
      if (status.error) setError("player.error");
      return;
    }
    if (status.positionMillis > 0 || status.isPlaying) last.current = status.positionMillis / 1000;
    if (status.didJustFinish) {
      finished.current = true;
      void saveProgress(mediaId, Math.floor(last.current), true).catch(() => {
        finished.current = false;
      });
    } else if (status.isPlaying) finished.current = false;
  };
  return (
    <View style={styles.container}>
      {error ? (
        <EmptyState
          message={t(error)}
          retry={error === "error.forbidden" ? undefined : () => retry((v) => v + 1)}
        />
      ) : uri ? (
        <Video
          ref={video}
          source={{ uri }}
          style={StyleSheet.absoluteFill}
          resizeMode={ResizeMode.CONTAIN}
          useNativeControls
          onLoad={onLoad}
          onPlaybackStatusUpdate={onStatus}
          onError={() => setError("player.error")}
        />
      ) : (
        <LoadingState label={t("player.loading")} />
      )}
      <Pressable
        accessibilityLabel={t("common.close")}
        accessibilityRole="button"
        style={[styles.close, { top: insets.top + 8, left: insets.left + 12 }]}
        onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}
      >
        <Ionicons name="close" size={26} color={colors.text} />
      </Pressable>
    </View>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#000", justifyContent: "center" },
  close: {
    position: "absolute",
    zIndex: 10,
    width: 46,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.overlay,
    borderRadius: 23,
  },
});
