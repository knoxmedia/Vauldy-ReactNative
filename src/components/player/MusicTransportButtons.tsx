import { Ionicons } from "@expo/vector-icons";
import { Pressable, View } from "react-native";
import { colors } from "@/constants/theme";
import { useT } from "@/i18n";

type Props = {
  playing: boolean;
  failed: boolean;
  canGoPrev: boolean;
  canGoNext: boolean;
  onPrev: () => void;
  onToggle: () => void;
  onNext: () => void;
  onStop: () => void;
};

export default function MusicTransportButtons(p: Props) {
  const t = useT();
  const controls = [
    ["play-skip-back", "music.prev", p.onPrev, !p.canGoPrev],
    [
      p.failed ? "refresh" : p.playing ? "pause" : "play",
      p.failed ? "common.retry" : p.playing ? "music.pause" : "common.play",
      p.onToggle,
      false,
    ],
    ["play-skip-forward", "music.next", p.onNext, !p.canGoNext],
    ["stop", "music.stop", p.onStop, false],
  ] as const;
  return (
    <View
      style={{
        flexDirection: "row",
        justifyContent: "space-evenly",
        alignSelf: "center",
        width: "100%",
        maxWidth: 440,
      }}
    >
      {controls.map(([icon, label, press, disabled], i) => (
        <Pressable
          key={i}
          accessibilityRole="button"
          accessibilityLabel={t(label)}
          accessibilityState={{ disabled }}
          disabled={disabled}
          onPress={press}
          style={({ pressed }) => ({
            alignItems: "center",
            justifyContent: "center",
            height: 44,
            width: 52,
            borderRadius: 22,
            opacity: disabled ? 0.32 : pressed ? 0.6 : 1,
            backgroundColor: i === 1 ? colors.brand : "transparent",
          })}
        >
          <Ionicons name={icon} color={i === 1 ? colors.onBrand : colors.text} size={22} />
        </Pressable>
      ))}
    </View>
  );
}
