import "../sentry";
import "../global.css";
import "@/backup/background-task";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import * as Sentry from "@sentry/react-native";
import * as Notifications from "expo-notifications";
import { Stack, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef } from "react";
import { View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { useAuthStore } from "@/auth/auth-store";
import { colors } from "@/ui/theme";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
});

function RootLayout() {
  const initialize = useAuthStore((state) => state.initialize);
  const router = useRouter();
  const handledNotificationIds = useRef(new Set<string>());

  useEffect(() => {
    void initialize();
  }, [initialize]);

  useEffect(() => {
    function openAnnouncement(response: Notifications.NotificationResponse): void {
      const { notification } = response;
      const data = notification.request.content.data;
      if (data?.type !== "PLATFORM_ANNOUNCEMENT") return;
      const id = notification.request.identifier;
      if (handledNotificationIds.current.has(id)) return;
      handledNotificationIds.current.add(id);
      router.push("/(app)/announcements");
    }

    const subscription = Notifications.addNotificationResponseReceivedListener(openAnnouncement);
    void Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (response) openAnnouncement(response);
      })
      .catch((error: unknown) => {
        console.warn("Could not read the initial notification response.", error);
      });

    return () => subscription.remove();
  }, [router]);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.background }}>
      <View className="screen-root bg-imara-canvas">
        <QueryClientProvider client={queryClient}>
          <StatusBar style="dark" />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: {
                backgroundColor: colors.background,
                flex: 1,
                justifyContent: "flex-start",
              },
            }}
          >
            <Stack.Screen name="index" />
            <Stack.Screen name="onboarding" />
            <Stack.Screen name="(auth)" />
            <Stack.Screen name="(app)" />
            <Stack.Screen name="invite" />
            <Stack.Screen name="share" />
            <Stack.Screen name="respond" />
            <Stack.Screen name="request" />
            <Stack.Screen name="capture" />
            <Stack.Screen name="gallery" />
            <Stack.Screen name="form/[token]" />
            <Stack.Screen name="marketing" />
          </Stack>
        </QueryClientProvider>
      </View>
    </GestureHandlerRootView>
  );
}

export default Sentry.wrap(RootLayout);
