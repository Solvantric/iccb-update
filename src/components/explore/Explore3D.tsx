"use client";
/** Loads the WebGL explorer only in the browser (three.js never ships to other pages). */
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";

const ExploreExperience = dynamic(() => import("./three/ExploreExperience"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full w-full place-items-center bg-[#0e0f11]">
      <div className="flex flex-col items-center gap-3 text-white/80">
        <span className="h-10 w-10 animate-spin rounded-full border-2 border-white/20 border-t-[#EB2127]" />
        <span className="text-[12px] font-semibold uppercase tracking-[0.2em]">Loading 3D campus</span>
      </div>
    </div>
  ),
});

export function Explore3D() {
  // /explore?hall=gulnaksha opens straight inside that hall
  const hall = useSearchParams().get("hall");
  return <ExploreExperience initialHall={hall} />;
}
