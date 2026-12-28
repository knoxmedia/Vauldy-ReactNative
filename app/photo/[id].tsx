import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  ActivityIndicator,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type GestureResponderEvent,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { fetchMedia, fetchMediaDetail, checkPlaybackAccess } from "@/api/client";
import type { MediaItem } from "@/api/types";
import EmptyState from "@/components/EmptyState";
import LoadingState from "@/components/LoadingState";
import { colors } from "@/constants/theme";
import { useMusicPreviewBar } from "@/hooks/useMusicPreviewBar";
import { useResource } from "@/hooks/useResource";
import { useT, useLocale } from "@/i18n";
import { photoMediumSrc, photoThumbSrc, mediaPlaySrc } from "@/lib/mediaUrl";
import { PHOTO_QUERY_LIMIT } from "@/lib/photoMasonry";
import { useGallery } from "@/store/gallery";

async function loadPhotos(id: number) {
  const gallery = useGallery.getState();
  if (gallery.start === id && gallery.items.some((x) => x.id === id)) return gallery.items;
  const selected = await fetchMediaDetail(id);
  if (selected.file_type !== "image") throw new Error("image");
  const items = selected.library_id
    ? await fetchMedia(selected.library_id, {
        file_type: "image",
        sort: "taken_desc",
        limit: PHOTO_QUERY_LIMIT,
      }).catch(() => [])
    : [];
  return items.some((item) => item.id === id) ? items : [selected];
}

export default function PhotoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const t = useT();
  useMusicPreviewBar();
  const { data, error, reload } = useResource(
    useCallback(() => loadPhotos(Number(id)), [id]),
    false,
  );
  const close = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)"));
  return (
    <View style={{ flex: 1, backgroundColor: colors.backgroundDeep }}>
      {data ? (
        <Gallery items={data} id={Number(id)} close={close} />
      ) : (
        <>
          <SafeAreaView edges={["top", "left"]}>
            <Control label={t("common.close")} icon="close" action={close} />
          </SafeAreaView>
          {error ? <EmptyState message={t(error)} retry={reload} /> : <LoadingState />}
        </>
      )}
    </View>
  );
}
function Control({
  label,
  icon,
  action,
  disabled = false,
}: {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  action: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={action}
      style={[styles.button, disabled && { opacity: 0.3 }]}
    >
      <Ionicons name={icon} size={23} color={colors.text} />
    </Pressable>
  );
}
const fit = { scale: 1, x: 0, y: 0 };
function distance(e: GestureResponderEvent) {
  const [a, b] = e.nativeEvent.touches;
  return a && b ? Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY) : 0;
}
function Gallery({ items, id, close }: { items: MediaItem[]; id: number; close: () => void }) {
  const t = useT(),
    locale = useLocale();
  const { width, height } = useWindowDimensions();
  const [index, setIndex] = useState(() => items.findIndex((item) => item.id === id));
  const item = items[index];
  const [chrome, show] = useState(true);
  const [original, setOriginal] = useState(false);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);
  const [size, setSize] = useState({ width: item.width, height: item.height });
  const [zoom, renderZoom] = useState(fit);
  const currentZoom = useRef(fit);
  const setZoom = useCallback((next: typeof fit) => {
    currentZoom.current = next;
    renderZoom(next);
  }, []);
  const start = useRef(fit),
    pinch = useRef(0),
    lastTap = useRef(0);
  const single = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => {
    lastTap.current = 0;
    setZoom(fit);
    return () => clearTimeout(single.current);
  }, [width, height, index, setZoom]);
  const move = useCallback(
    (delta: number) => {
      const i = index + delta;
      if (i < 0 || i >= items.length) return;
      if (useGallery.getState().items === items) useGallery.setState({ current: items[i].id });
      setIndex(i);
      setSize({ width: items[i].width, height: items[i].height });
      setZoom(fit);
      setOriginal(false);
      setFailed(false);
      setLoading(true);
    },
    [index, items, setZoom],
  );
  const toggleZoom = useCallback(() => {
    setZoom(currentZoom.current.scale > 1 ? fit : { scale: 2, x: 0, y: 0 });
  }, [setZoom]);
  // Keep the responder's gesture state across renders caused by dragging and pinching.
  const gestures = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onPanResponderGrant: (e) => {
          start.current = currentZoom.current;
          pinch.current = distance(e);
        },
        onPanResponderMove: (e, g) => {
          const dist = distance(e);
          if (dist && !pinch.current) {
            pinch.current = dist;
            start.current = currentZoom.current;
          }
          const origin = start.current;
          if (!dist && pinch.current) return;
          const scale = dist ? Math.max(1, Math.min(5, (origin.scale * dist) / pinch.current)) : origin.scale;
          if (scale === 1 && origin.scale === 1 && !dist) return;
          const ratio = size.width && size.height ? size.width / size.height : width / height;
          const bound = (v: number, max: number) =>
            Math.sign(v) * Math.min(Math.abs(v), Math.max(0, max / 2));
          setZoom({
            scale,
            x: bound(origin.x + g.dx, Math.min(width, height * ratio) * scale - width),
            y: bound(origin.y + g.dy, Math.min(height, width / ratio) * scale - height),
          });
        },
        onPanResponderRelease: (_, g) => {
          if (pinch.current) return;
          if (
            Math.abs(g.dx) > 44 &&
            Math.abs(g.dx) > Math.abs(g.dy) * 1.1 &&
            currentZoom.current.scale === 1
          ) {
            move(g.dx < 0 ? 1 : -1);
            return;
          }
          if (Math.abs(g.dx) + Math.abs(g.dy) > 10) return;
          const now = Date.now();
          clearTimeout(single.current);
          if (now - lastTap.current < 280) {
            toggleZoom();
            lastTap.current = 0;
          } else {
            lastTap.current = now;
            single.current = setTimeout(() => show((v) => !v), 280);
          }
        },
      }),
    [height, width, size, move, setZoom, toggleZoom],
  );
  const src = original ? mediaPlaySrc(item.id) : photoMediumSrc(item.id);
  const date = item.photo_taken_at ? new Date(item.photo_taken_at) : null;
  const visible = chrome || failed;
  return (
    <>
      <StatusBar hidden={!visible} />
      <View style={styles.imageArea} {...gestures.panHandlers}>
        <View
          pointerEvents="none"
          style={{
            flex: 1,
            transform: [{ translateX: zoom.x }, { translateY: zoom.y }, { scale: zoom.scale }],
          }}
        >
          <Image
            key={src + ":" + retry}
            source={{ uri: src }}
            style={StyleSheet.absoluteFill}
            contentFit="contain"
            placeholder={{ uri: photoThumbSrc(item.id) }}
            placeholderContentFit="contain"
            transition={150}
            onLoad={(e) => {
              setSize(e.source);
              setLoading(false);
            }}
            onError={() => {
              setLoading(false);
              setFailed(true);
            }}
          />
        </View>
      </View>
      {loading && (
        <ActivityIndicator pointerEvents="none" style={StyleSheet.absoluteFill} color={colors.brand} />
      )}
      {failed && (
        <View style={styles.error}>
          <EmptyState
            message={t("photo.error")}
            retry={() => {
              setRetry((v) => v + 1);
              setFailed(false);
              setLoading(true);
            }}
          />
        </View>
      )}
      {visible && (
        <SafeAreaView
          pointerEvents="box-none"
          style={[StyleSheet.absoluteFill, { justifyContent: "space-between" }]}
        >
          <View style={styles.row}>
            <Control icon="close" label={t("common.close")} action={close} />
            <Text style={styles.text}>
              {(index + 1).toLocaleString(locale)} / {items.length.toLocaleString(locale)}
            </Text>
            <Control
              icon={zoom.scale > 1 ? "contract-outline" : "expand-outline"}
              label={t(zoom.scale > 1 ? "photo.fit" : "photo.zoom")}
              action={toggleZoom}
            />
          </View>
          <View style={styles.row}>
            <Control
              icon="chevron-back"
              label={t("photo.prev")}
              disabled={index === 0}
              action={() => move(-1)}
            />
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={styles.text}>
                {item.title || item.file_path}
              </Text>
              {date && Number.isFinite(+date) && (
                <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                  {date.toLocaleDateString(locale)}
                </Text>
              )}
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={async () => {
                if (!original) {
                  try {
                    if (!(await checkPlaybackAccess())) return Alert.alert(t("photo.permission"));
                  } catch {
                    return Alert.alert(t("error.network"));
                  }
                }
                setZoom(fit);
                setLoading(true);
                setOriginal(!original);
                setFailed(false);
              }}
              style={styles.original}
            >
              <Text style={{ color: colors.brand }}>{t(original ? "photo.fit" : "photo.original")}</Text>
            </Pressable>
            <Control
              icon="chevron-forward"
              label={t("photo.next")}
              disabled={index === items.length - 1}
              action={() => move(1)}
            />
          </View>
        </SafeAreaView>
      )}
    </>
  );
}
const styles = StyleSheet.create({
  imageArea: {
    ...StyleSheet.absoluteFillObject,
    // Keep double-click selection and browser dragging from taking over a swipe.
    ...Platform.select({ web: { userSelect: "none" as const, touchAction: "none" as const } }),
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.overlay,
    paddingVertical: 4,
  },
  text: { fontSize: 14, color: colors.text, fontWeight: "600" },
  button: { height: 46, width: 46, alignItems: "center", justifyContent: "center" },
  original: { minHeight: 44, justifyContent: "center", paddingHorizontal: 6 },
  error: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.overlay, justifyContent: "center" },
});
