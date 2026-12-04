import Constants from "expo-constants";
import { Platform } from "react-native";
import * as Sentry from "@sentry/react-native";

const extra = Constants.expoConfig?.extra;
const sentryDsn = typeof extra?.sentryDsn === "string" ? extra.sentryDsn : undefined;

Sentry.init({
  dsn: sentryDsn,
  enabled: Boolean(sentryDsn),
  environment:
    typeof extra?.sentryEnvironment === "string"
      ? extra.sentryEnvironment
      : __DEV__
        ? "development"
        : "production",
  release: typeof extra?.sentryRelease === "string" ? extra.sentryRelease : undefined,
  sendDefaultPii: false,
  enableLogs: true,
  tracesSampleRate: __DEV__ ? 1 : 0.1,
  // IMARA handles private documents; keep replay collection off pending a screen-by-screen review.
  replaysSessionSampleRate: 0,
  replaysOnErrorSampleRate: 0,
  tracePropagationTargets: [
    /^https:\/\/api\.useimara\.space\/api\/v1(?:\/|$)/,
    /^http:\/\/localhost:\d+\/api\/v1(?:\/|$)/,
  ],
  integrations: (defaultIntegrations) => [
    ...defaultIntegrations,
    ...(Platform.OS === "web"
      ? [
          Sentry.browserReplayIntegration({
            maskAllText: true,
            maskAllInputs: true,
            blockAllMedia: true,
          }),
        ]
      : [
          Sentry.mobileReplayIntegration({
            maskAllText: true,
            maskAllImages: true,
            maskAllVectors: true,
          }),
        ]),
  ],
});
