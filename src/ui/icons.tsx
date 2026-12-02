import { Platform, type ColorValue } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";

export type IconName =
  | "home"
  | "folder"
  | "workspace"
  | "calendar"
  | "profile"
  | "overview"
  | "star"
  | "announcement"
  | "lock"
  | "signature"
  | "approval"
  | "reminder"
  | "chat"
  | "pricing"
  | "trash"
  | "help"
  | "files"
  | "arrow"
  | "checkCircle"
  | "checkSquare"
  | "mail"
  | "person"
  | "eye"
  | "eyeOff"
  | "duplicate"
  | "search"
  | "notes"
  | "clock"
  | "plus";

type IconPrimitive =
  | { type: "path"; d: string; fill?: boolean }
  | { type: "rect"; x: number; y: number; width: number; height: number; rx?: number }
  | { type: "circle"; cx: number; cy: number; r: number };

const icons: Record<IconName, IconPrimitive[]> = {
  home: [
    { type: "path", d: "M3.5 10.5 12 3.5l8.5 7" },
    { type: "path", d: "M5.5 9V19.5A1.5 1.5 0 0 0 7 21h10a1.5 1.5 0 0 0 1.5-1.5V9" },
    { type: "path", d: "M9.5 21v-6.5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1V21" },
  ],
  folder: [
    {
      type: "path",
      d: "M3 7.5A2.5 2.5 0 0 1 5.5 5H10l2 2h6.5A2.5 2.5 0 0 1 21 9.5v8A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5v-10Z",
    },
    { type: "path", d: "M3 10h18" },
  ],
  workspace: [
    { type: "path", d: "M3 21h18" },
    { type: "path", d: "M5.5 21V7.5L12 3.5l6.5 4V21" },
    { type: "path", d: "M10 21v-5.5h4V21" },
    { type: "circle", cx: 9.5, cy: 10, r: 0.75 },
    { type: "circle", cx: 14.5, cy: 10, r: 0.75 },
    { type: "circle", cx: 9.5, cy: 13, r: 0.75 },
    { type: "circle", cx: 14.5, cy: 13, r: 0.75 },
  ],
  calendar: [
    { type: "rect", x: 3.5, y: 5, width: 17, height: 15.5, rx: 2.5 },
    { type: "path", d: "M8 3v3.5M16 3v3.5M3.5 10h17" },
  ],
  profile: [
    { type: "circle", cx: 12, cy: 8.25, r: 3.75 },
    { type: "path", d: "M4.5 20.25a7.5 7.5 0 0 1 15 0" },
  ],
  overview: [
    { type: "rect", x: 3.5, y: 3.5, width: 7, height: 7, rx: 1.75 },
    { type: "rect", x: 13.5, y: 3.5, width: 7, height: 7, rx: 1.75 },
    { type: "rect", x: 3.5, y: 13.5, width: 7, height: 7, rx: 1.75 },
    { type: "rect", x: 13.5, y: 13.5, width: 7, height: 7, rx: 1.75 },
  ],
  star: [
    {
      type: "path",
      d: "m12 3.2 2.68 5.43 6 .87-4.34 4.23 1.02 5.97L12 16.88l-5.36 2.82 1.02-5.97L3.32 9.5l6-.87L12 3.2Z",
    },
  ],
  announcement: [
    {
      type: "path",
      d: "M4 10.5v3a1.5 1.5 0 0 0 1.5 1.5H8l8.5 4.5V4.5L8 9H5.5A1.5 1.5 0 0 0 4 10.5Z",
    },
    { type: "path", d: "M7.5 15l1.75 5" },
    { type: "path", d: "M19.5 9.5a3.5 3.5 0 0 1 0 5" },
  ],
  lock: [
    { type: "rect", x: 4.5, y: 10.5, width: 15, height: 10, rx: 2.25 },
    { type: "path", d: "M8 10.5V7.5a4 4 0 0 1 8 0v3" },
    { type: "circle", cx: 12, cy: 15.5, r: 1.1 },
  ],
  signature: [
    { type: "path", d: "M4 19.5h16" },
    {
      type: "path",
      d: "M5.5 16.5c1.5-2.5 4.5-7.5 7.5-10.5a1.6 1.6 0 0 1 2.3 2.2L9.5 15c-1 1.2-2.5 1.5-4 1.5Z",
    },
  ],
  approval: [
    {
      type: "path",
      d: "m12 2.8 2.25 1.65 2.78-.12.82 2.66 2.25 1.65-.82 2.66.82 2.66-2.25 1.65-.82 2.66-2.78-.12L12 21.2l-2.25-1.65-2.78.12-.82-2.66-2.25-1.65.82-2.66-.82-2.66 2.25-1.65.82-2.66 2.78.12L12 2.8Z",
    },
    { type: "path", d: "m8.8 12.2 2.1 2.1 4.4-4.5" },
  ],
  reminder: [
    {
      type: "path",
      d: "M18 9.5a6 6 0 0 0-12 0c0 5.5-2.5 6.5-2.5 8.25h17c0-1.75-2.5-2.75-2.5-8.25Z",
    },
    { type: "path", d: "M9.75 20.5a2.5 2.5 0 0 0 4.5 0" },
  ],
  chat: [
    {
      type: "path",
      d: "M20 11.75a7.75 7.75 0 0 1-11.4 6.8L4 20l1.45-4.35A7.75 7.75 0 1 1 20 11.75Z",
    },
    { type: "circle", cx: 9, cy: 11.75, r: 0.75 },
    { type: "circle", cx: 12, cy: 11.75, r: 0.75 },
    { type: "circle", cx: 15, cy: 11.75, r: 0.75 },
  ],
  pricing: [
    { type: "path", d: "M12 2.5v19" },
    {
      type: "path",
      d: "M16.5 7a3.25 3.25 0 0 0-3.25-2.25h-2.5a3.25 3.25 0 0 0 0 6.5h2.5a3.25 3.25 0 0 1 0 6.5h-2.75A3.25 3.25 0 0 1 7.5 15.5",
    },
  ],
  trash: [
    { type: "path", d: "M4 6.5h16" },
    { type: "path", d: "M9 6.5V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5v2" },
    { type: "path", d: "M6 6.5l1 13a2 2 0 0 0 2 1.75h6a2 2 0 0 0 2-1.75l1-13" },
    { type: "path", d: "M10.5 11v5.5M13.5 11v5.5" },
  ],
  help: [
    { type: "circle", cx: 12, cy: 12, r: 9 },
    { type: "path", d: "M9.5 9.25a2.5 2.5 0 0 1 4.85.85c0 1.85-2.35 2.4-2.35 4.15" },
    { type: "circle", cx: 12, cy: 17, r: 0.75 },
  ],
  files: [
    {
      type: "path",
      d: "M14.5 3H6.5A2 2 0 0 0 4.5 5v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V8L14.5 3Z",
    },
    { type: "path", d: "M14.5 3v5H19.5" },
    { type: "path", d: "M8.5 13h7M8.5 16.5h4.5" },
  ],
  arrow: [
    { type: "path", d: "M5 12h14" },
    { type: "path", d: "m13.5 6.5 5.5 5.5-5.5 5.5" },
  ],
  checkCircle: [
    { type: "circle", cx: 12, cy: 12, r: 9 },
    { type: "path", d: "m8.5 12.2 2.3 2.3 4.7-4.8" },
  ],
  checkSquare: [
    { type: "rect", x: 4, y: 4, width: 16, height: 16, rx: 3 },
    { type: "path", d: "m8 12 2.5 2.5L16.5 8.5" },
  ],
  mail: [
    { type: "rect", x: 3, y: 5, width: 18, height: 14, rx: 2 },
    { type: "path", d: "m4 7 8 6 8-6" },
  ],
  person: [
    { type: "circle", cx: 12, cy: 8, r: 3.5 },
    { type: "path", d: "M5 20a7 7 0 0 1 14 0" },
  ],
  eye: [
    { type: "path", d: "M2.5 12s3.2-6 9.5-6 9.5 6 9.5 6-3.2 6-9.5 6-9.5-6-9.5-6Z" },
    { type: "circle", cx: 12, cy: 12, r: 2.5 },
  ],
  eyeOff: [
    { type: "path", d: "m3 3 18 18M10.6 6.2A10.7 10.7 0 0 1 12 6c6.3 0 9.5 6 9.5 6a15 15 0 0 1-3.1 3.7M6.2 6.3C3.9 7.8 2.5 12 2.5 12s3.2 6 9.5 6c.8 0 1.6-.1 2.3-.3" },
    { type: "path", d: "M9.9 9.9a3 3 0 0 0 4.2 4.2" },
  ],
  duplicate: [
    { type: "rect", x: 8.5, y: 8.5, width: 11.5, height: 11.5, rx: 2 },
    { type: "path", d: "M5.5 15.5H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8.5a2 2 0 0 1 2 2v.5" },
  ],
  search: [
    { type: "circle", cx: 11, cy: 11, r: 7 },
    { type: "path", d: "m20.5 20.5-4.35-4.35" },
  ],
  notes: [
    {
      type: "path",
      d: "M14.5 3H6.5A2 2 0 0 0 4.5 5v14a2 2 0 0 0 2 2h6.5",
    },
    { type: "path", d: "M14.5 3v5H19.5" },
    { type: "path", d: "M8.5 12.5h5M8.5 16h3" },
    { type: "path", d: "m16.2 19.8 3.8-3.8 1.5 1.5-3.8 3.8-2.1.6.6-2.1Z" },
  ],
  clock: [
    { type: "circle", cx: 12, cy: 12, r: 9 },
    { type: "path", d: "M12 7v5l3.25 2" },
  ],
  plus: [
    { type: "path", d: "M12 5v14M5 12h14" },
  ],
};

export function AppIcon({
  name,
  size = 20,
  color = "#116A3D",
  strokeWidth = 1.7,
  filled = false,
}: {
  name: IconName;
  size?: number;
  color?: ColorValue;
  strokeWidth?: number;
  filled?: boolean;
}) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      {...(Platform.OS === "web" ? {} : { accessibilityElementsHidden: true })}
    >
      {icons[name].map((primitive, index) => {
        const key = `${name}-${index}`;

        if (primitive.type === "rect") {
          return (
            <Rect
              key={key}
              x={primitive.x}
              y={primitive.y}
              width={primitive.width}
              height={primitive.height}
              rx={primitive.rx ?? 0}
              fill={filled ? color : "none"}
              stroke={color}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          );
        }

        if (primitive.type === "circle") {
          return (
            <Circle
              key={key}
              cx={primitive.cx}
              cy={primitive.cy}
              r={primitive.r}
              fill={filled || primitive.r <= 1.2 ? color : "none"}
              stroke={color}
              strokeWidth={primitive.r <= 1.2 ? 0 : strokeWidth}
            />
          );
        }

        return (
          <Path
            key={key}
            d={primitive.d}
            fill={filled || primitive.fill ? color : "none"}
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        );
      })}
    </Svg>
  );
}