"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, type ComponentType } from "react";
import type { GameId } from "@/data/games";
import {
  challengePresets,
  readChallengePreset,
  supportsTeacherChallenges,
  type ChallengePreset,
} from "@/utils/challengeLinks";

function GameLoading() {
  return (
    <p role="status" className="panel p-6 text-muted">
      Loading game…
    </p>
  );
}

// Random challenges start in the browser, avoiding mismatched server/client puzzles.
// Each import becomes a separate chunk; visiting one game does not load every game.
const screens: Record<GameId, ComponentType<{ preset?: ChallengePreset }>> = {
  hex: dynamic(() => import("./HexadecimalHackerGame"), {
    ssr: false,
    loading: GameLoading,
  }),
  "network-builder": dynamic(() => import("./BuildNetworkGame"), {
    ssr: false,
    loading: GameLoading,
  }),
  "circuit-builder": dynamic(() => import("./LogicCircuitBuilderGame"), {
    ssr: false,
    loading: GameLoading,
  }),
  subnets: dynamic(() => import("./SubnetChallengeGame"), {
    ssr: false,
    loading: GameLoading,
  }),
  "cpu-cycle": dynamic(() => import("./CpuCycleGame"), {
    ssr: false,
    loading: GameLoading,
  }),
  "main-memory": dynamic(() => import("./MainMemoryLabGame"), {
    ssr: false,
    loading: GameLoading,
  }),
  "cpu-upgrade": dynamic(() => import("./CpuUpgradeChallengeGame"), {
    ssr: false,
    loading: GameLoading,
  }),
  ipv4: dynamic(() => import("./IPv4AddressLabGame"), {
    ssr: false,
    loading: GameLoading,
  }),
  "logic-ii": dynamic(() => import("./LogicGatesIIGame"), {
    ssr: false,
    loading: GameLoading,
  }),
  logic: dynamic(() => import("./LogicGatesGame"), {
    ssr: false,
    loading: GameLoading,
  }),
  bubble: dynamic(() => import("./BubbleSortGame"), {
    ssr: false,
    loading: GameLoading,
  }),
  binary: dynamic(() => import("./BinaryBuilderGame"), {
    ssr: false,
    loading: GameLoading,
  }),
  search: dynamic(() => import("./SearchSprintGame"), {
    ssr: false,
    loading: GameLoading,
  }),
  selection: dynamic(() => import("./SelectionSortGame"), {
    ssr: false,
    loading: GameLoading,
  }),
  insertion: dynamic(() => import("./InsertionSortGame"), {
    ssr: false,
    loading: GameLoading,
  }),
  pathfinding: dynamic(() => import("./PathfindingGridGame"), {
    ssr: false,
    loading: GameLoading,
  }),
  modulo: dynamic(() => import("./ModuloMasteryGame"), {
    ssr: false,
    loading: GameLoading,
  }),
  dividend: dynamic(() => import("./DividendBuilderGame"), {
    ssr: false,
    loading: GameLoading,
  }),
  "packet-routing": dynamic(() => import("./PacketRoutingRaceGame"), {
    ssr: false,
    loading: GameLoading,
  }),
};

type GameScreenProps = {
  gameId: GameId;
  title: string;
  slug: string;
};

function PresetScreen({ gameId, title, slug }: GameScreenProps) {
  const searchParams = useSearchParams();
  const preset = readChallengePreset(slug, searchParams);
  const Screen = screens[gameId];
  return (
    <div aria-label={title}>
      {preset && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-x-5 gap-y-1 rounded-lg border border-accent/25 bg-panel px-4 py-2 text-sm">
          <p className="font-semibold text-accent">
            Teacher challenge: {challengePresets[preset]}
          </p>
          <Link
            className="inline-flex min-h-11 items-center text-muted underline underline-offset-4 hover:text-foreground"
            href={`/games/${slug}`}
          >
            Return to standard game
          </Link>
        </div>
      )}
      <Screen key={preset ?? "standard"} preset={preset} />
    </div>
  );
}

export default function GameScreen(props: GameScreenProps) {
  if (supportsTeacherChallenges(props.slug)) {
    return (
      <Suspense fallback={<GameLoading />}>
        <PresetScreen {...props} />
      </Suspense>
    );
  }
  const Screen = screens[props.gameId];
  return (
    <div aria-label={props.title}>
      <Screen />
    </div>
  );
}
