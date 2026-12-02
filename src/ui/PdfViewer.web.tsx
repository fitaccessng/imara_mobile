import { createElement } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

export default function PdfViewer({ uri, style }: {
  uri: string;
  onError?: (error: unknown) => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.container, style]}>
      {createElement("iframe", {
        src: uri,
        title: "PDF document preview",
        style: { width: "100%", height: "100%", border: 0 },
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { overflow: "hidden" },
});
