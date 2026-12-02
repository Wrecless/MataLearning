"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import {
  challengeGames,
  challengePath,
  challengePresets,
  isChallengePreset,
  type ChallengePreset,
} from "../utils/challengeLinks";

const subscribe = () => () => undefined;
const getOrigin = () => window.location.origin;
const getServerOrigin = () => "";
const field =
  "mt-2 min-h-11 w-full min-w-0 rounded-lg border border-accent/30 bg-canvas px-3 py-2 text-foreground disabled:opacity-60";

export default function TeacherChallengeLinks() {
  const origin = useSyncExternalStore(subscribe, getOrigin, getServerOrigin);
  const [slug, setSlug] = useState("binary-builder");
  const [preset, setPreset] = useState<ChallengePreset>("starter");
  const [copiedUrl, setCopiedUrl] = useState("");
  const [failedUrl, setFailedUrl] = useState("");
  const path = challengePath(slug, preset)!;
  const url = `${origin}${path}`;

  async function copyLink() {
    setCopiedUrl("");
    setFailedUrl("");
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(url);
    } catch {
      setFailedUrl(url);
    }
  }

  return (
    <section
      id="teacher-challenges"
      aria-labelledby="teacher-challenges-title"
      className="panel mt-5 scroll-mt-5 p-5 sm:p-8"
    >
      <h2
        id="teacher-challenges-title"
        className="font-display text-2xl font-bold text-foreground"
      >
        Teacher challenge links
      </h2>
      <p className="mt-2 max-w-prose text-muted">
        Choose a game and difficulty. Share the link to open that challenge
        directly, without an account.
      </p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="min-w-0 text-sm font-semibold">
          <label htmlFor="teacher-challenge-game">Game</label>
          <select
            id="teacher-challenge-game"
            className={field}
            value={slug}
            disabled={!origin}
            onChange={(event) => setSlug(event.target.value)}
          >
            {Object.entries(challengeGames).map(([key, game]) => (
              <option key={key} value={key}>
                {game.title}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-0 text-sm font-semibold">
          <label htmlFor="teacher-challenge-preset">Question set</label>
          <select
            id="teacher-challenge-preset"
            className={field}
            value={preset}
            disabled={!origin}
            onChange={(event) => {
              if (isChallengePreset(event.target.value))
                setPreset(event.target.value);
            }}
          >
            {Object.entries(challengePresets).map(([key, title]) => (
              <option key={key} value={key}>
                {title}
              </option>
            ))}
          </select>
        </div>
      </div>
      <label className="mt-4 block text-sm font-semibold">
        Shareable link
        <input
          className={field}
          value={url}
          readOnly
          onFocus={(event) => event.currentTarget.select()}
        />
      </label>
      <div className="mt-4 flex flex-wrap gap-3">
        <button
          className="icon-button disabled:opacity-60"
          type="button"
          disabled={!origin}
          onClick={copyLink}
        >
          Copy link
        </button>
        <Link className="icon-button" href={path}>
          Open challenge
        </Link>
      </div>
      <p role="status" className="mt-2 text-sm text-muted">
        {copiedUrl === url
          ? "Link copied."
          : failedUrl === url
            ? "Clipboard unavailable. Select the link above and copy it manually."
            : ""}
      </p>
    </section>
  );
}
