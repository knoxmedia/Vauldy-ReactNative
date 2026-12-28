import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { MediaItem } from "@/api/types";
import { colors, radius, typography } from "@/constants/theme";
import { useLocale, useT } from "@/i18n";
import { photoThumbSrc } from "@/lib/mediaUrl";
import {
  layoutPhotos,
  visiblePhotos,
  groupPhotos,
  photoMasonryColumnCount,
  photoMasonryColumnWidth,
  type PhotoDim,
} from "@/lib/photoMasonry";
import { useGallery } from "@/store/gallery";

export default function PhotoMasonryList({ items }: { items: MediaItem[] }) {
  const t = useT(),
    locale = useLocale();
  const { width, height, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const available = width - 32 - insets.left - insets.right;
  const cols = width < height && width < 600 ? 2 : photoMasonryColumnCount(available);
  const w = photoMasonryColumnWidth(available, cols);
  const router = useRouter();
  const scroller = useRef<ScrollView>(null);
  const [band, setBand] = useState(0);
  const scrollY = useRef(0);
  const viewport = useRef(height);
  const [dims, setDims] = useState(new Map<number, PhotoDim>());
  const groups = useMemo(() => groupPhotos(items), [items]);
  const ordered = useMemo(() => groups.flatMap(([, list]) => list), [groups]);
  const layout = useMemo(
    () => layoutPhotos(groups, cols, w, dims, 22 + Math.ceil(23 * fontScale)),
    [groups, cols, w, dims, fontScale],
  );
  const screen = Math.max(400, height);
  const photos = useMemo(() => visiblePhotos(layout.photos, band, screen), [layout, band, screen]);
  const headings = useMemo(() => visiblePhotos(layout.headings, band, screen), [layout, band, screen]);
  useEffect(() => {
    setBand(Math.floor(scrollY.current / screen));
  }, [screen]);
  useEffect(
    () => () => {
      if (useGallery.getState().items === ordered)
        useGallery.setState({ items: [], current: undefined, start: undefined });
    },
    [ordered],
  );
  const formatter = useMemo(
    () => new Intl.DateTimeFormat(locale, { year: "numeric", month: "long" }),
    [locale],
  );
  const [selected, select] = useState<number>();
  useFocusEffect(
    useCallback(() => {
      const { items: source, current, start } = useGallery.getState();
      if (source !== ordered || !current) return;
      select(current);
      const frame = requestAnimationFrame(() => {
        const target = layout.photos.find((photo) => photo.item.id === current);
        if (
          target &&
          (current !== start ||
            target.top < scrollY.current ||
            target.top > scrollY.current + viewport.current)
        ) {
          const y = Math.min(Math.max(0, layout.height - viewport.current), Math.max(0, target.top - 40));
          setBand(Math.floor(y / screen));
          scroller.current?.scrollTo({ y, animated: false });
        }
        useGallery.setState({ items: [], current: undefined, start: undefined });
      });
      return () => cancelAnimationFrame(frame);
    }, [ordered, layout, screen]),
  );
  return (
    <ScrollView
      ref={scroller}
      scrollEventThrottle={64}
      contentContainerStyle={{ paddingBottom: 20 }}
      onLayout={(e) => {
        viewport.current = e.nativeEvent.layout.height;
      }}
      onScroll={(e) => {
        scrollY.current = Math.max(0, e.nativeEvent.contentOffset.y);
        setBand(Math.floor(scrollY.current / screen));
      }}
    >
      <View style={{ height: layout.height }}>
        {headings.map(({ month, count, top, height: rowHeight }) => (
          <View key={month} style={[styles.label, { top, height: rowHeight }]}>
            <Text style={typography.subtitle}>
              {month ? formatter.format(new Date(month + "-01T12:00:00")) : t("photo.undated")}
            </Text>
            <Text style={typography.caption}>{count.toLocaleString(locale)}</Text>
          </View>
        ))}
        {photos.map(({ item, left, top, height: tileHeight }) => (
          <View key={item.id} style={{ position: "absolute", left, top, width: w, height: tileHeight }}>
            <Tile
              item={item}
              selected={selected === item.id}
              open={() => {
                useGallery.setState({ items: ordered, start: item.id, current: item.id });
                router.push(`/photo/${item.id}`);
              }}
              measure={(size) => {
                if (!dims.has(item.id) && (!item.width || !item.height) && size.w && size.h)
                  setDims((old) => (old.has(item.id) ? old : new Map(old).set(item.id, size)));
              }}
            />
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

function Tile({
  item,
  open,
  selected,
  measure,
}: {
  item: MediaItem;
  open: () => void;
  selected: boolean;
  measure: (size: PhotoDim) => void;
}) {
  const [failed, fail] = useState(false);
  const t = useT();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={failed ? t("common.retry") : item.title || t("media.view_photo")}
      style={[styles.tile, selected && { borderColor: colors.brand, borderWidth: 2 }]}
      onPress={failed ? () => fail(false) : open}
    >
      {failed ? (
        <Ionicons name="refresh" size={23} color={colors.brand} />
      ) : (
        <Image
          style={StyleSheet.absoluteFill}
          source={{ uri: photoThumbSrc(item.id) }}
          contentFit="contain"
          transition={140}
          onLoad={({ source }) => measure({ w: source.width, h: source.height })}
          onError={() => fail(true)}
        />
      )}
    </Pressable>
  );
}
const styles = StyleSheet.create({
  label: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    position: "absolute",
    left: 0,
    right: 0,
  },
  tile: {
    flex: 1,
    borderRadius: radius.md,
    overflow: "hidden",
    backgroundColor: colors.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
  },
});
