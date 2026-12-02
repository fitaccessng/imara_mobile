import Svg, { Circle, Path, Polygon } from "react-native-svg";
import { View } from "react-native";

type AuthIllustrationKind = "login" | "register" | "verify" | "recover" | "onboarding";

const artwork: Record<"login" | "register", { icon: string; detail: string }> = {
  login: { icon: "M119 91h122v74H119z M136 111h46 M136 126h72 M136 141h52", detail: "M218 97l12 12 22-25" },
  register: { icon: "M119 91h122v74H119z M136 111h46 M136 126h72 M136 141h52", detail: "M213 91V78a17 17 0 0 1 34 0v13" },
};

export function AuthIllustration({ kind }: { kind: AuthIllustrationKind }) {
  if (kind === "onboarding") {
    return (
      <View accessible={false} className="h-[128px] w-full">
        <Svg width="100%" height="100%" viewBox="0 0 240 138">
          <Polygon points="20,82 115,39 220,78 123,121" fill="#E8F7EF" />
          <Polygon points="38,91 119,54 200,83 120,116" fill="#D9F1E4" />
          <Path d="M75 52 82 35a7 7 0 0 1 7-4h30l12 9h30a7 7 0 0 1 7 7v38a8 8 0 0 1-8 8H83a8 8 0 0 1-8-8Z" fill="#087E49" />
          <Path d="m75 52 11-2 77 17-3 20a7 7 0 0 1-7 6H84a8 8 0 0 1-9-8Z" fill="#0B9257" />
          <Path d="m86 50 7-15a4 4 0 0 1 4-2h22l12 9h29a5 5 0 0 1 5 5v18" fill="none" stroke="#0B7042" strokeWidth="2" />
        </Svg>
      </View>
    );
  }

  if (kind === "verify" || kind === "recover") {
    return (
      <View accessible={false} className="h-[62px] w-full items-center justify-center">
        <Svg width={58} height={48} viewBox="0 0 64 52">
          <Path d="M8 11h44v30H8z" fill="#fff" stroke="#16834A" strokeWidth={2.2} strokeLinejoin="round" />
          <Path d="m9 13 21 16 21-16" fill="none" stroke="#16834A" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
          <Circle cx={50} cy={38} r={10} fill="#16834A" />
          <Path d="m45.5 38 3.2 3.2 5.8-6.2" fill="none" stroke="#fff" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </View>
    );
  }

  const { icon, detail } = artwork[kind];

  return (
    <View accessible={false} className="h-[94px] w-full items-center justify-center">
      <View className="h-[76px] w-[76px] items-center justify-center rounded-[18px] bg-imara-wash">
        <Svg width={66} height={66} viewBox="96 55 170 130">
          <Path d={icon} fill="none" stroke="#16834A" strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
          <Path d={detail} fill="none" stroke="#116A3D" strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </View>
    </View>
  );
}
