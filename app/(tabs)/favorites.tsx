import { useRouter } from "expo-router";
import { useResource } from "@/hooks/useResource";
import { FlatList, StyleSheet, Text, View } from "react-native";

import { fetchFavorites } from "@/api/client";
import EmptyState from "@/components/EmptyState";
import LoadingState from "@/components/LoadingState";
import MediaCard from "@/components/MediaCard";
import Screen from "@/components/Screen";
import { colors, spacing } from "@/constants/theme";
import { useT } from "@/i18n";

export default function FavoritesScreen() {
  const router = useRouter();
  const t = useT();
  const { data, error, loading, reload } = useResource(fetchFavorites);
  const items = data ?? [];
  if (loading) return <LoadingState />;
  return (
    <Screen area="tabs">
      <Text style={styles.title}>{t("favorites.title")}</Text>
      <FlatList
        data={items}
        keyExtractor={(item) => String(item.id)}
        numColumns={3}
        columnWrapperStyle={styles.row}
        contentContainerStyle={styles.list}
        ListHeaderComponent={error ? <EmptyState message={t(error)} retry={reload} /> : null}
        ListEmptyComponent={error ? null : <EmptyState message={t("favorites.empty")} />}
        renderItem={({ item }) => (
          <View style={styles.cell}>
            <MediaCard fill item={item} onPress={() => router.push(`/media/${item.id}`)} />
          </View>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: {
    color: colors.text,
    fontSize: 22,
    fontWeight: "700",
    marginBottom: spacing.md,
    marginTop: spacing.sm,
  },
  list: { paddingBottom: 20 },
  row: { justifyContent: "flex-start", gap: "3%", marginBottom: 16 },
  cell: { width: "31.33%" },
});
