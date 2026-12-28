import axios from "axios";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Text, TextInput } from "react-native";
import { fetchUserInfo, login } from "@/api/client";
import ConnectForm, { styles } from "@/components/ConnectForm";
import { useT, type MessageKey } from "@/i18n";
import { useAuthStore } from "@/store/auth";
import { useConfigStore } from "@/store/config";

export default function LoginScreen() {
  const t = useT();
  const router = useRouter();
  const appName = useConfigStore((s) => s.appName);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<MessageKey>();
  async function submit() {
    if (loading) return;
    if (!username.trim() || !password) return setError("login.required");
    const server = useConfigStore.getState().serverUrl;
    setLoading(true);
    setError(undefined);
    try {
      const token = await login(username.trim(), password);
      if (server !== useConfigStore.getState().serverUrl) return;
      const user = await fetchUserInfo(token);
      if (server === useConfigStore.getState().serverUrl) useAuthStore.getState().signIn(token, user);
    } catch (e) {
      setError(axios.isAxiosError(e) && e.response?.status === 401 ? "login.failure" : "error.network");
    } finally {
      setLoading(false);
    }
  }
  return (
    <ConnectForm
      title={t("login.title", { appName })}
      subtitle={t("login.subtitle")}
      submit={t("login.submit")}
      error={error && t(error)}
      loading={loading}
      onSubmit={submit}
      onSecondary={() => router.push("/setup")}
      secondary={t("setup.change")}
    >
      <Text style={styles.label}>{t("login.username")}</Text>
      <TextInput
        accessibilityLabel={t("login.username")}
        style={styles.input}
        value={username}
        onChangeText={setUsername}
        autoCapitalize="none"
        autoComplete="username"
        autoCorrect={false}
      />
      <Text style={styles.label}>{t("login.password")}</Text>
      <TextInput
        accessibilityLabel={t("login.password")}
        style={styles.input}
        value={password}
        onChangeText={setPassword}
        onSubmitEditing={submit}
        secureTextEntry
        autoComplete="current-password"
        autoCapitalize="none"
      />
    </ConnectForm>
  );
}
