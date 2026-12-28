import { useState } from "react";
import { useRouter } from "expo-router";
import { Image } from "expo-image";
import { RefreshControl, ScrollView, StyleSheet, Text, View, Pressable } from "react-native";
import { fetchLibraries, fetchMedia, fetchUserHistory } from "@/api/client";
import LibraryCard from "@/components/LibraryCard";
import LoadingState from "@/components/LoadingState";
import EmptyState from "@/components/EmptyState";
import MediaCard from "@/components/MediaCard";
import Screen from "@/components/Screen";
import { colors, spacing } from "@/constants/theme";
import { useResource } from "@/hooks/useResource";
import { useT } from "@/i18n";
import { continueVideos } from "@/lib/home";
import { useConfigStore } from "@/store/config";

const history = () => fetchUserHistory(24);
// The server applies access checks and creation order across visible libraries.
const recent = () => fetchMedia(undefined, { sort: "created_desc", limit: 12 });

export default function HomeScreen() {
  const t = useT();
  const router = useRouter();
  const appName = useConfigStore((s) => s.appName);
  const libs = useResource(fetchLibraries),
    play = useResource(history),
    added = useResource(recent);
  const libraries = libs.data?.filter((l) => l.enabled !== 0) ?? [];
  const videos = continueVideos(play.data ?? [], libs.data);
  const items = (added.data ?? []).filter(
    (item) => !libs.data || libraries.some((l) => l.id === item.library_id),
  );
  const [pulling, setPulling] = useState(false);
  async function refresh() {
    setPulling(true);
    try {
      await Promise.all([libs.reload(), play.reload(), added.reload()]);
    } finally {
      setPulling(false);
    }
  }
  return (
    <Screen area="tabs" padded={false}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 24 }}
        refreshControl={<RefreshControl refreshing={pulling} tintColor={colors.brand} onRefresh={refresh} />}
      >
        <View style={styles.brand}>
          <Image
            source={require("../../assets/icon.png")}
            style={{ width: 32, height: 32, borderRadius: 9 }}
          />
          <Text style={styles.name} numberOfLines={1}>
            {appName}
          </Text>
        </View>
        {(videos.length > 0 || play.error) && (
          <View>
            <Text style={styles.heading}>{t("home.continue")}</Text>
            {play.error && <EmptyState message={t(play.error)} retry={play.reload} />}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
              {videos.map((item) => (
                <MediaCard
                  key={item.id}
                  item={item}
                  aspect="landscape"
                  onPress={() =>
                    router.push({ pathname: "/media/[id]", params: { id: item.id, position: item.position } })
                  }
                  onPlay={() =>
                    router.push({
                      pathname: "/player/[id]",
                      params: { id: item.id, position: item.position },
                    })
                  }
                />
              ))}
            </ScrollView>
          </View>
        )}
        <View style={styles.line}>
          <Text style={[styles.heading, { flex: 1 }]}>{t("home.libraries")}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.navigate("/(tabs)/browse")}
            style={styles.all}
          >
            <Text style={{ color: colors.brand, fontWeight: "600" }}>{t("common.all")} ›</Text>
          </Pressable>
        </View>
        {libs.error ? (
          <EmptyState message={t(libs.error)} retry={libs.reload} />
        ) : libs.loading ? (
          <LoadingState />
        ) : !libraries.length ? (
          <EmptyState message={t("library.empty")} />
        ) : null}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
          {libraries.map((lib) => (
            <LibraryCard
              key={lib.id}
              library={lib}
              compact
              onPress={() => router.push(`/library/${lib.id}`)}
            />
          ))}
        </ScrollView>
        {(items.length > 0 || added.error) && (
          <View>
            <Text style={styles.heading}>{t("home.recent")}</Text>
            {added.error && <EmptyState message={t(added.error)} retry={added.reload} />}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={[styles.row, { gap: 10 }]}
            >
              {items.map((item) => (
                <MediaCard key={item.id} item={item} onPress={() => router.push(`/media/${item.id}`)} />
              ))}
            </ScrollView>
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}
const styles = StyleSheet.create({
  brand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: spacing.md,
    paddingTop: 10,
  },
  name: { fontSize: 25, fontWeight: "700", letterSpacing: -0.6, color: colors.text, flexShrink: 1 },
  heading: {
    fontSize: 18,
    color: colors.text,
    fontWeight: "700",
    paddingHorizontal: 16,
    marginTop: 22,
    marginBottom: 12,
  },
  row: { gap: 12, paddingHorizontal: 16 },
  line: { flexDirection: "row", alignItems: "center" },
  all: { paddingHorizontal: 16, justifyContent: "center", minHeight: 44, marginTop: 10 },
});
