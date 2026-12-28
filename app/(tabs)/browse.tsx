import { useRouter } from "expo-router";
import { useResource } from "@/hooks/useResource";
import { FlatList, StyleSheet, Text } from "react-native";

import { fetchLibraries } from "@/api/client";
import EmptyState from "@/components/EmptyState";
import LibraryCard from "@/components/LibraryCard";
import LoadingState from "@/components/LoadingState";
import Screen from "@/components/Screen";
import { colors, spacing } from "@/constants/theme";
import { useT } from "@/i18n";

export default function BrowseScreen() {
  const router = useRouter();
  const t = useT();
  const { data, error, loading, reload } = useResource(fetchLibraries);
  const libraries = data?.filter((l) => l.enabled !== 0) ?? [];
  if (loading) return <LoadingState />;
  return (
    <Screen area="tabs">
      <Text style={styles.title}>{t("browse.title")}</Text>
      <FlatList
        data={libraries}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        ListHeaderComponent={error ? <EmptyState message={t(error)} retry={reload} /> : null}
        ListEmptyComponent={error ? null : <EmptyState message={t("library.empty")} />}
        renderItem={({ item }) => (
          <LibraryCard library={item} onPress={() => router.push(`/library/${item.id}`)} />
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
});
