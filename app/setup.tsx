import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Text, TextInput } from "react-native";
import { probeServer } from "@/api/client";
import ConnectForm, { styles } from "@/components/ConnectForm";
import { colors } from "@/constants/theme";
import { useT } from "@/i18n";
import { useAuthStore } from "@/store/auth";
import { normalizeServerUrl } from "@/lib/serverUrl";
import { useConfigStore } from "@/store/config";

export default function SetupScreen() {
  const router = useRouter();
  const t = useT();
  const serverUrl = useConfigStore((s) => s.serverUrl);
  const token = useAuthStore((s) => s.token);
  const [url, setUrl] = useState(serverUrl || "http://127.0.0.1:8200");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  function cancel() {
    request.current?.abort();
    if (router.canGoBack()) router.back();
    else router.replace(token ? "/(tabs)" : "/login");
  }
  async function connect() {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setError(false);
    setLoading(true);
    try {
      const normalized = normalizeServerUrl(url);
      const appName = await probeServer(normalized, controller.signal);
      if (controller.signal.aborted) return;
      if (serverUrl === normalized && router.canGoBack()) {
        router.back();
        return;
      }
      if (token) useAuthStore.getState().clearSession();
      useConfigStore.setState({ serverUrl: normalized, appName });
      if (router.canDismiss()) router.dismissAll();
      router.replace("/login");
    } catch {
      if (!controller.signal.aborted) setError(true);
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setLoading(false);
    }
  }
  return (
    <ConnectForm
      title={t("setup.title")}
      subtitle={t(token ? "setup.switchHint" : "setup.subtitle")}
      error={error ? t("setup.failure") : undefined}
      loading={loading}
      submit={t("setup.continue")}
      onSubmit={connect}
      showLanguage={!token}
      secondary={t("common.cancel")}
      allowCancel
      onSecondary={serverUrl ? cancel : undefined}
    >
      <Text style={styles.label}>{t("setup.url")}</Text>
      <TextInput
        accessibilityLabel={t("setup.url")}
        editable={!loading}
        value={url}
        onChangeText={setUrl}
        onSubmitEditing={connect}
        style={styles.input}
        autoCorrect={false}
        autoCapitalize="none"
        keyboardType="url"
        placeholder={t("setup.url_placeholder")}
        placeholderTextColor={colors.textMuted}
      />
    </ConnectForm>
  );
}
