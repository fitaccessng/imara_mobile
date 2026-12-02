import Pdf from "react-native-pdf";
import type { StyleProp, ViewStyle } from "react-native";

export default function PdfViewer({
  uri,
  onError,
  style,
}: {
  uri: string;
  onError?: (error: unknown) => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pdf
      source={{ uri, cache: true }}
      trustAllCerts={false}
      enablePaging
      enableAntialiasing
      style={style}
      onError={onError}
    />
  );
}
