// fork: the own picture or emoji of a folder or project row.
import { ImageIcon } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";

import type { HelmNodeStyle } from "./helmLayoutModel";
import { getHelmIconUrl, requestHelmIcon, subscribeHelmIcons } from "./helmSyncFiles";

export function hasHelmGlyph(style: HelmNodeStyle | undefined): boolean {
  return Boolean(style?.icon || style?.emoji);
}

function IconPicture(props: { readonly icon: string }) {
  const url = useSyncExternalStore(
    subscribeHelmIcons,
    () => getHelmIconUrl(props.icon),
    () => null,
  );
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- reads the picture file through the desktop app, outside React
  useEffect(() => {
    requestHelmIcon(props.icon);
  }, [props.icon]);
  if (url === null)
    return <ImageIcon aria-hidden className="size-4 shrink-0 text-sidebar-muted-foreground" />;
  return (
    <img
      src={url}
      alt=""
      aria-hidden
      draggable={false}
      className="size-4 shrink-0 rounded-sm object-contain"
    />
  );
}

export function HelmNodeGlyph(props: { readonly style: HelmNodeStyle | undefined }) {
  if (props.style?.icon) return <IconPicture icon={props.style.icon} />;
  return (
    <span
      aria-hidden
      className="flex size-4 shrink-0 items-center justify-center text-sm leading-none"
    >
      {props.style?.emoji}
    </span>
  );
}
