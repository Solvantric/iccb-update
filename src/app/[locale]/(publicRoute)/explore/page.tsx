import { Suspense } from "react";
import type { Metadata } from "next";
import { Explore3D } from "@/components/explore/Explore3D";

export const metadata: Metadata = {
  title: "Explore ICCB in 3D",
  description:
    "Fly around International Convention City Bashundhara in 3D — every hall, Expo Village and parking — then walk inside any hall to see the stage, seating, mezzanine, green rooms and kitchen.",
};

export default function ExplorePage() {
  return (
    <div className="h-[100svh] min-h-[560px] pt-[88px] sm:pt-[112px]">
      <Suspense>
        <Explore3D />
      </Suspense>
    </div>
  );
}
