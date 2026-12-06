// fork: a small popover to give a folder or project its own colour, emoji or picture.
import { useGT } from "gt-react";
import { isProjectFaviconFallbackUrl } from "@t3tools/shared/projectFavicon";
import { GlobeIcon, ImageIcon } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";

import { cn } from "~/lib/utils";
import { toastManager } from "../../components/ui/toast";
import { appAtomRegistry } from "../../rpc/atomRegistry";
import { projectFaviconUrlAtom } from "../../state/assets";
import { helmFileFromUrl } from "./helmIconFile";
import { HelmNodeGlyph } from "./HelmNodeGlyph";
import { useHelmPictureFromFile } from "./helmPicture";
import { helmLayoutActions, useHelmLayout } from "./helmLayoutActions";
import {
  helmStylePicker,
  useHelmStylePickerTarget,
  type HelmStylePickerProject,
} from "./helmStylePickerStore";

const COLORS = [
  "#4f8cff",
  "#14b8a6",
  "#22c55e",
  "#84cc16",
  "#f59e0b",
  "#f97316",
  "#ef4444",
  "#ec4899",
  "#a855f7",
  "#94a3b8",
] as const;

const EMOJIS = [
  "📁",
  "💼",
  "🏠",
  "🛒",
  "💎",
  "🎵",
  "🎓",
  "🏥",
  "💰",
  "📦",
  "✈️",
  "🧪",
  "🛠️",
  "🌱",
  "⭐",
  "🔥",
  "📝",
  "🎯",
  "🧩",
  "🌍",
  "👪",
  "💻",
  "🤖",
  "🧠",
] as const;

const PICKER_WIDTH = 248;
const PICKER_HEIGHT = 340;

export function HelmStylePicker() {
  const target = useHelmStylePickerTarget();
  if (target === null) return null;
  return createPortal(
    <PickerBody
      key={target.id}
      id={target.id}
      position={target.position}
      project={target.project}
    />,
    document.body,
  );
}

function PickerBody(props: {
  id: string;
  position: { x: number; y: number };
  project: HelmStylePickerProject | undefined;
}) {
  const gt = useGT();
  const layout = useHelmLayout();
  const style = layout.styles?.[props.id];
  const rootRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [custom, setCustom] = useState("");
  const pickFile = useHelmPictureFromFile();
  const takeFavicon = async (project: HelmStylePickerProject) => {
    const url = appAtomRegistry.get(
      projectFaviconUrlAtom({
        environmentId: project.environmentId,
        cwd: project.workspaceRoot,
        faviconPath: project.faviconPath,
      }),
    );
    if (!url || isProjectFaviconFallbackUrl(url)) {
      toastManager.add({
        type: "info",
        title: gt`This project has no favicon`,
        description: gt`Use a picture file instead.`,
      });
      return;
    }
    try {
      await pickFile(props.id, await helmFileFromUrl(url));
    } catch (error) {
      console.error("Helm: could not take the project favicon", error);
      toastManager.add({ type: "error", title: gt`Could not read the project's favicon` });
    }
  };

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- closes on outside click and Escape, which only the document can report
  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) helmStylePicker.close();
    };
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") helmStylePicker.close();
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, []);

  const left = Math.max(8, Math.min(props.position.x, window.innerWidth - PICKER_WIDTH - 8));
  const top = Math.max(8, Math.min(props.position.y, window.innerHeight - PICKER_HEIGHT - 8));
  const applyCustom = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    helmLayoutActions.setStyle(props.id, { emoji: custom, icon: null });
    setCustom("");
  };

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-label={gt`Colour, emoji and picture`}
      style={{ left, top, width: PICKER_WIDTH }}
      className="fixed z-50 rounded-lg border border-border bg-popover p-3 text-popover-foreground shadow-lg"
    >
      <div className="mb-1.5 text-xs font-medium text-muted-foreground">{gt`Colour`}</div>
      <div className="mb-3 flex flex-wrap gap-1.5">
        {COLORS.map((color) => (
          <button
            key={color}
            type="button"
            aria-label={gt`Colour ${{ color }}`}
            aria-pressed={style?.color === color}
            onClick={() => helmLayoutActions.setStyle(props.id, { color })}
            style={{ backgroundColor: color }}
            className={cn(
              "size-5 rounded-full outline-none ring-offset-2 ring-offset-popover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
              style?.color === color && "ring-2 ring-foreground",
            )}
          />
        ))}
        <button
          type="button"
          onClick={() => helmLayoutActions.setStyle(props.id, { color: null })}
          className="rounded-md px-1.5 text-xs text-muted-foreground hover:bg-accent"
        >
          {gt`Auto`}
        </button>
      </div>
      <div className="mb-1.5 text-xs font-medium text-muted-foreground">{gt`Emoji`}</div>
      <div className="mb-2 grid grid-cols-8 gap-0.5">
        {EMOJIS.map((emoji) => (
          <button
            key={emoji}
            type="button"
            aria-label={emoji}
            aria-pressed={style?.emoji === emoji}
            onClick={() => helmLayoutActions.setStyle(props.id, { emoji, icon: null })}
            className={cn(
              "flex size-7 items-center justify-center rounded-md text-base hover:bg-accent",
              style?.emoji === emoji && "bg-accent",
            )}
          >
            {emoji}
          </button>
        ))}
      </div>
      <div className="mb-2 flex items-center gap-2">
        <input
          value={custom}
          onChange={(event) => setCustom(event.target.value)}
          onKeyDown={applyCustom}
          placeholder={gt`Any emoji, then Enter`}
          aria-label={gt`Any emoji`}
          className="min-w-0 flex-1 rounded-md border border-input bg-transparent px-2 py-1 text-sm outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        />
        <button
          type="button"
          onClick={() => helmLayoutActions.setStyle(props.id, { emoji: null, icon: null })}
          className="rounded-md px-1.5 py-1 text-xs text-muted-foreground hover:bg-accent"
        >
          {gt`Clear`}
        </button>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        aria-label={gt`Picture file`}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void pickFile(props.id, file);
        }}
      />
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        className="flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-left text-sm hover:bg-accent"
      >
        {style?.icon ? (
          <HelmNodeGlyph style={style} />
        ) : (
          <ImageIcon aria-hidden className="size-4 text-muted-foreground" />
        )}
        {gt`Picture from a file...`}
      </button>
      {props.project ? (
        <button
          type="button"
          onClick={() => void takeFavicon(props.project!)}
          className="mt-0.5 flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-left text-sm hover:bg-accent"
        >
          <GlobeIcon aria-hidden className="size-4 text-muted-foreground" />
          {gt`Take the project's favicon`}
        </button>
      ) : null}
    </div>
  );
}
