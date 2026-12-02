import { View } from "react-native";

export function AuthBackdrop({ bottom = false }: { bottom?: boolean }) {
  return (
    <View pointerEvents="none" className="absolute inset-0 overflow-hidden">
      <View className="absolute -right-[123px] -top-[149px] h-[260px] w-[290px] rotate-[-14deg] rounded-full bg-[#F1FAF5]" />
      <View className="absolute -right-[100px] -top-[126px] h-[210px] w-[238px] rotate-[-14deg] rounded-full border-[24px] border-[#E6F6ED]" />
      {bottom ? (
        <>
          <View className="absolute -bottom-[128px] -left-[132px] h-[250px] w-[280px] rotate-[-16deg] rounded-full bg-[#F1FAF5]" />
          <View className="absolute -bottom-[112px] -left-[106px] h-[204px] w-[230px] rotate-[-16deg] rounded-full border-[23px] border-[#E6F6ED]" />
        </>
      ) : null}
    </View>
  );
}
