
import { Tabs } from "expo-router";
import { Platform, StyleSheet, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppIcon, type IconName } from "@/ui/icons";
import { colors } from "@/ui/theme";

const tabIcons: Record<string, IconName> = {
  index: "home",
  tasks: "overview",
  calendar: "calendar",
  workspace: "workspace",
  "all-pages": "overview",
};

const tabLabels: Record<string, string> = {
  index: "Home",
  tasks: "Tasks",
  calendar: "Calendar",
  workspace: "Workspace",
  "all-pages": "Explore",
};

export default function AppLayout() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const compact = width < 350;

  return (
    <View className="screen-root bg-imara-canvas">
      <Tabs
        screenOptions={({ route }) => {
        const iconName = tabIcons[route.name] ?? "overview";
        const label = tabLabels[route.name] ?? route.name;

        return {
          headerShown: false,
          tabBarHideOnKeyboard: true,
          tabBarShowLabel: true,
          sceneStyle: {
            flex: 1,
            justifyContent: "flex-start",
          },

          title: label,

          tabBarActiveTintColor: colors.greenDark,
          tabBarInactiveTintColor: colors.muted,

          tabBarStyle: [
            styles.tabBar,
            {
              height: 62 + insets.bottom,
              paddingBottom: Math.max(insets.bottom, 7),
            },
          ],

          tabBarItemStyle: styles.tabItem,

          tabBarLabelStyle: [
            styles.tabLabel,
            compact && styles.compactLabel,
          ],

          tabBarIcon: ({ focused, color }) => (
            <View
              style={[
                styles.iconWrapper,
                compact && styles.compactIconWrapper,
                focused && styles.iconWrapperActive,
              ]}
            >
              <AppIcon
                name={iconName}
                size={compact ? 19 : 21}
                color={color}
                strokeWidth={focused ? 2.3 : 1.8}
              />
            </View>
          ),

          tabBarAccessibilityLabel: `${label} tab`,
        };
        }}
      >
      {/* MAIN NAVIGATION */}

      <Tabs.Screen
        name="index"
        options={{ title: "Home" }}
      />

      <Tabs.Screen
        name="tasks"
        options={{ title: "Tasks" }}
      />

      <Tabs.Screen
        name="calendar"
        options={{ title: "Calendar" }}
      />

      <Tabs.Screen
        name="workspace"
        options={{ title: "Workspace" }}
      />

      <Tabs.Screen
        name="all-pages"
        options={{ title: "Explore" }}
      />

      {/* FILE MANAGEMENT */}

      <Tabs.Screen name="files" options={{ tabBarItemStyle: styles.hiddenTab }} />
      <Tabs.Screen name="file-favorites" options={{ tabBarItemStyle: styles.hiddenTab }} />
      <Tabs.Screen name="file-trash" options={{ tabBarItemStyle: styles.hiddenTab }} />
      <Tabs.Screen name="file-search" options={{ tabBarItemStyle: styles.hiddenTab }} />
      <Tabs.Screen name="smart-files" options={{ tabBarItemStyle: styles.hiddenTab }} />
      <Tabs.Screen name="storage" options={{ tabBarItemStyle: styles.hiddenTab }} />
      <Tabs.Screen name="device-backup" options={{ tabBarItemStyle: styles.hiddenTab }} />
      <Tabs.Screen name="scan" options={{ tabBarItemStyle: styles.hiddenTab }} />
      <Tabs.Screen name="documents" options={{ tabBarItemStyle: styles.hiddenTab }} />
      <Tabs.Screen name="document-tools" options={{ tabBarItemStyle: styles.hiddenTab }} />
      <Tabs.Screen name="file-requests" options={{ tabBarItemStyle: styles.hiddenTab }} />

      {/* ACCOUNT AND SETTINGS */}

      <Tabs.Screen name="account-settings" options={{ tabBarItemStyle: styles.hiddenTab }} />
      <Tabs.Screen name="notification-settings" options={{ tabBarItemStyle: styles.hiddenTab }} />
      <Tabs.Screen name="biometric" options={{ tabBarItemStyle: styles.hiddenTab }} />
      <Tabs.Screen name="deep-links" options={{ tabBarItemStyle: styles.hiddenTab }} />
      <Tabs.Screen name="offline-support" options={{ tabBarItemStyle: styles.hiddenTab }} />
      <Tabs.Screen name="native-support" options={{ tabBarItemStyle: styles.hiddenTab }} />
      <Tabs.Screen name="support" options={{ tabBarItemStyle: styles.hiddenTab }} />
      <Tabs.Screen name="billing" options={{ tabBarItemStyle: styles.hiddenTab }} />

      {/* PRODUCTIVITY */}

      <Tabs.Screen name="productivity" options={{ tabBarItemStyle: styles.hiddenTab }} />
      <Tabs.Screen name="reminders" options={{ tabBarItemStyle: styles.hiddenTab }} />
      <Tabs.Screen name="notes" options={{ tabBarItemStyle: styles.hiddenTab }} />
      <Tabs.Screen name="meetings" options={{ tabBarItemStyle: styles.hiddenTab }} />
      <Tabs.Screen name="forms" options={{ tabBarItemStyle: styles.hiddenTab }} />
      <Tabs.Screen name="events" options={{ tabBarItemStyle: styles.hiddenTab }} />

      {/* COMMUNICATIONS */}

      <Tabs.Screen name="communications" options={{ tabBarItemStyle: styles.hiddenTab }} />
      <Tabs.Screen name="notifications" options={{ tabBarItemStyle: styles.hiddenTab }} />
      <Tabs.Screen name="announcements" options={{ tabBarItemStyle: styles.hiddenTab }} />
      <Tabs.Screen name="chat" options={{ tabBarItemStyle: styles.hiddenTab }} />

      <Tabs.Screen
        name="conversation/[conversationId]"
        options={{ tabBarItemStyle: styles.hiddenTab }}
      />

      {/* BUSINESS WORKSPACE */}

      <Tabs.Screen name="workspace-calendar" options={{ tabBarItemStyle: styles.hiddenTab }} />
      <Tabs.Screen name="workspace-files" options={{ tabBarItemStyle: styles.hiddenTab }} />
      <Tabs.Screen
        name="workspace-file-deliveries"
        options={{ tabBarItemStyle: styles.hiddenTab }}
      />
      <Tabs.Screen name="workspace-team" options={{ tabBarItemStyle: styles.hiddenTab }} />
      <Tabs.Screen name="workspace-invite" options={{ tabBarItemStyle: styles.hiddenTab }} />
      <Tabs.Screen name="workspace-invitations" options={{ tabBarItemStyle: styles.hiddenTab }} />
      <Tabs.Screen name="workspace-activity" options={{ tabBarItemStyle: styles.hiddenTab }} />

      <Tabs.Screen
        name="workspace-member/[memberId]"
        options={{ tabBarItemStyle: styles.hiddenTab }}
      />

      <Tabs.Screen
        name="workspace-member/[memberId]/permissions"
        options={{ tabBarItemStyle: styles.hiddenTab }}
      />

      <Tabs.Screen name="workspace-chat" options={{ tabBarItemStyle: styles.hiddenTab }} />
      <Tabs.Screen name="workspace-approvals" options={{ tabBarItemStyle: styles.hiddenTab }} />

      {/* DOCUMENT WORKFLOWS */}

      <Tabs.Screen name="signatures" options={{ tabBarItemStyle: styles.hiddenTab }} />
      <Tabs.Screen name="approval-workflow" options={{ tabBarItemStyle: styles.hiddenTab }} />

      {/* ANALYTICS */}

      <Tabs.Screen name="analytics" options={{ tabBarItemStyle: styles.hiddenTab }} />
      </Tabs>
    </View>
  );
}

const styles = StyleSheet.create({
  hiddenTab: {
    display: "none",
  },

  tabBar: {
    backgroundColor: colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
    paddingTop: 6,
    elevation: Platform.OS === "android" ? 3 : 0,
  },

  tabItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 0,
  },

  iconWrapper: {
    width: 40,
    height: 27,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
  },
  compactIconWrapper: {
    width: 36,
    height: 26,
  },

  iconWrapperActive: {
    backgroundColor: colors.greenWash,
  },

  tabLabel: {
    fontSize: 10,
    fontWeight: "600",
    letterSpacing: 0.05,
    marginTop: 2,
    textAlign: "center",
  },

  compactLabel: {
    fontSize: 10,
    letterSpacing: 0,
  },
});
