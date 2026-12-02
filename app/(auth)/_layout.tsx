
import { Redirect, Stack } from "expo-router";
import { ActivityIndicator, Text, View } from "react-native";

import { useAuthStore } from "@/auth/auth-store";
import { colors } from "@/ui/theme";

export default function AuthLayout() {
  const status = useAuthStore((state) => state.status);

  // Show a loading screen while checking the user's session.
  if (status === "checking") {
    return (
      <View className="flex-1 items-center justify-center gap-[18px] bg-white px-7">
        <Text className="text-center text-[24px] font-bold text-imara-ink">
          Your space, in sync.
        </Text>
        <Text className="max-w-[350px] text-center text-[15px] leading-[23px] text-imara-muted">
          Checking your secure IMARA session…
        </Text>
        <ActivityIndicator color={colors.green} />
      </View>
    );
  }

  // Prevent authenticated users from accessing auth screens.
  if (status === "signedIn") {
    return <Redirect href="/(app)" />;
  }

  return (
    <View className="screen-root bg-imara-canvas">
      <Stack
        screenOptions={{
          headerShown: false,

          // Consistent IMARA background and top-aligned screen content.
          contentStyle: {
            backgroundColor: colors.background,
            flex: 1,
            justifyContent: "flex-start",
          },

          // Smooth navigation between authentication screens.
          animation: "fade",

          // Enable natural navigation gestures.
          gestureEnabled: true,
          fullScreenGestureEnabled: true,

          // Prevent unwanted header shadows.
          headerShadowVisible: false,
        }}
      >
      <Stack.Screen
        name="login"
        options={{
          animation: "fade",
          gestureEnabled: false,
        }}
      />

      <Stack.Screen
        name="register"
        options={{
          animation: "slide_from_right",
        }}
      />

      <Stack.Screen
        name="verify-email"
        options={{
          animation: "slide_from_right",
        }}
      />

      <Stack.Screen
        name="forgot-password"
        options={{
          animation: "slide_from_right",
        }}
      />

      <Stack.Screen
        name="reset-password"
        options={{
          animation: "slide_from_right",
        }}
      />
      </Stack>
    </View>
  );
}
