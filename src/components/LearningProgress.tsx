"use client";

import React from "react";
import Link from "next/link";
import { games } from "../data/games";
import {
  type LearningOutcome,
  type LearningSkillProgress,
  useLearningProgress,
} from "../utils/learningProgress";
import { useCompletedGames } from "../utils/progress";

const playableGames = games.filter((game) => game.status === "Ready");
const outcomeLabels: Record<LearningOutcome, string> = {
  independent: "Independent",
  assisted: "With help",
  retry: "Try again",
};
const acronymLabels: Readonly<Record<string, string>> = {
  cpu: "CPU",
  ipv4: "IPv4",
  ip: "IP",
  lan: "LAN",
  ram: "RAM",
  rgb: "RGB",
  wan: "WAN",
};

function skillLabel(skill: string) {
  const label = skill
    .replaceAll(/[-_]/g, " ")
    .replaceAll(/\b(cpu|ipv4|ip|lan|ram|rgb|wan)\b/g, (word) => acronymLabels[word]);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export default function LearningProgress() {
  return (
    <LearningProgressDashboard
      progress={useLearningProgress()}
      completedGames={useCompletedGames()}
    />
  );
}

export function LearningProgressDashboard({
  progress,
  completedGames,
}: {
  progress: readonly LearningSkillProgress[];
  completedGames: ReadonlySet<string>;
}) {
  const groups = playableGames
    .map((game) => ({ game, entries: progress.filter((entry) => entry.gameId === game.id) }))
    .filter((group) => group.entries.length > 0);
  const skills = groups.flatMap((group) => group.entries);
  const independent = skills.filter((entry) => entry.best === "independent").length;
  const assisted = skills.filter((entry) => entry.best === "assisted").length;
  const practice = groups
    .map(({ game, entries }) => ({ game, entries: entries.filter((entry) => entry.latest !== "independent") }))
    .filter((group) => group.entries.length > 0);
  const completed = playableGames.filter((game) => completedGames.has(game.id)).length;

  return (
    <section id="learning-progress" aria-labelledby="learning-progress-title" className="panel mt-5 min-w-0 scroll-mt-5 p-5 sm:p-8">
      <h2 id="learning-progress-title" className="font-display text-3xl font-bold text-foreground">
        Your learning progress
      </h2>
      <p className="mt-2 max-w-prose text-muted">
        Progress is kept in this browser when storage is available. Not every game records skill results.
      </p>
      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-muted">
        <li>{`${completed} ${completed === 1 ? "game" : "games"} completed`}</li>
        {skills.length > 0 && (
          <>
            <li className="text-accent">{`${independent} ${independent === 1 ? "skill" : "skills"} demonstrated independently`}</li>
            <li>{`${assisted} ${assisted === 1 ? "skill" : "skills"} solved with help`}</li>
          </>
        )}
      </ul>
      {skills.length === 0 ? (
        <p className="mt-4 border-t border-accent/15 pt-3 text-sm text-muted">
          No skill results yet. <a href="#game-library" className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-4">Browse the game library</a>.
        </p>
      ) : (
        <details className="mt-4 border-t border-accent/15 pt-1">
          <summary className="min-h-11 cursor-pointer rounded-sm py-3 font-semibold text-accent">
            View skill progress{practice.length > 0 && ` and what to practise next`}
          </summary>
          {practice.length > 0 && (
            <div className="mt-3">
              <h3 className="font-display text-xl font-bold text-warning">Practice next</h3>
              <p className="mt-1 max-w-prose text-sm text-muted">
                Revisit skills you last tried with help or didn’t get right.
              </p>
              <ul className="mt-2 divide-y divide-accent/15">
                {practice.map(({ game, entries }) => (
                  <li key={game.id} className="grid min-w-0 gap-x-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] sm:items-baseline">
                    <Link href={`/games/${game.slug}`} className="flex min-h-11 w-fit items-center text-sm font-semibold text-foreground underline decoration-accent underline-offset-4 hover:text-accent">{game.title}</Link>
                    <p className="pb-3 text-sm wrap-anywhere text-muted sm:py-3">
                      {entries.map((entry) => skillLabel(entry.skill)).join(", ")}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <h3 className="mt-4 font-display text-xl font-bold text-foreground">Skill details</h3>
          <ul className="mt-1 divide-y divide-accent/15">
            {groups.map(({ game, entries }) => (
              <li key={game.id} className="py-3">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h4 className="font-semibold text-foreground">{game.title}</h4>
                  {completedGames.has(game.id) && <span className="text-sm text-muted">Game completed</span>}
                </div>
                <ul className="mt-2 space-y-2">
                  {entries.map(({ skill, latest, best }) => (
                    <li key={skill} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
                      <span className="wrap-anywhere text-muted">{skillLabel(skill)}</span>
                      <span className={latest === "independent" ? "text-accent" : "text-warning"}>
                        {`Latest: ${outcomeLabels[latest]}`}
                      </span>
                      {best !== latest && <span className="text-muted">{`Best: ${outcomeLabels[best]}`}</span>}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
