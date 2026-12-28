import { Ionicons } from "@expo/vector-icons";
import * as FileSystem from "expo-file-system";
import * as Sharing from "expo-sharing";
import { useState, useEffect } from "react";
import { ActivityIndicator, Alert, Pressable } from "react-native";
import { colors } from "@/constants/theme";
import { useT } from "@/i18n";
import { absoluteUrl } from "@/lib/mediaUrl";
import { useAuthStore } from "@/store/auth";

export default function DocumentDownload({
  id,
  title,
  format,
}: {
  id: number;
  title: string;
  format: string;
}) {
  const t = useT();
  const allowed = useAuthStore((s) => s.canDownload && s.canPlay === true && s.role !== "api_client");
  const [busy, setBusy] = useState(false);
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    if (allowed)
      Sharing.isAvailableAsync()
        .then(setAvailable)
        .catch(() => {});
  }, [allowed]);
  if (!allowed || !available) return null;
  const save = async () => {
    const { token } = useAuthStore.getState();
    if (busy || !token || !FileSystem.cacheDirectory) return;
    const folder = FileSystem.cacheDirectory + "vauldy-" + id + "-" + Date.now() + "/";
    const name = (title || String(id)).replace(/[^\p{L}\p{N} ._-]/gu, "_").slice(0, 72);
    const extension = format.replace(/[^a-z0-9]/gi, "");
    const path =
      folder + name + (extension && !name.toLowerCase().endsWith("." + extension) ? "." + extension : "");
    setBusy(true);
    try {
      await FileSystem.makeDirectoryAsync(folder, { intermediates: true });
      if (useAuthStore.getState().token !== token) return;
      const file = await FileSystem.downloadAsync(absoluteUrl(`/api/v1/media/${id}/play?download=1`), path, {
        headers: { Authorization: "Bearer " + token },
      });
      if (useAuthStore.getState().token !== token) return;
      if (file.status === 403) return Alert.alert(t("error.forbidden"));
      if (file.status !== 200) throw new Error("download");
      await Sharing.shareAsync(file.uri, { dialogTitle: t("reader.download") });
    } catch {
      Alert.alert(t("common.error"));
    } finally {
      setBusy(false);
      await FileSystem.deleteAsync(folder, { idempotent: true }).catch(() => {});
    }
  };
  return (
    <Pressable
      disabled={busy}
      onPress={save}
      accessibilityRole="button"
      accessibilityLabel={t("reader.download")}
      style={{ height: 44, width: 44, justifyContent: "center", alignItems: "center" }}
    >
      {busy ? (
        <ActivityIndicator color={colors.brand} />
      ) : (
        <Ionicons name="download-outline" size={22} color={colors.brand} />
      )}
    </Pressable>
  );
}
