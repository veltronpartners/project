import { VeltronMark } from "@/components/shared/VeltronLogo";

export default function PortalLoading() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <VeltronMark className="h-10 w-11 animate-pulse" />
    </div>
  );
}
