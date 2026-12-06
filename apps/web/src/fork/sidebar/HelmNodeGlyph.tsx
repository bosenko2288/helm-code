// fork: the own picture or emoji of a folder or project row.
import type { HelmNodeStyle } from "./helmLayoutModel";

export function hasHelmGlyph(style: HelmNodeStyle | undefined): boolean {
  return Boolean(style?.icon || style?.emoji);
}

export function HelmNodeGlyph(props: { readonly style: HelmNodeStyle | undefined }) {
  if (props.style?.icon) {
    return (
      <img
        src={props.style.icon}
        alt=""
        aria-hidden
        draggable={false}
        className="size-4 shrink-0 rounded-sm object-contain"
      />
    );
  }
  return (
    <span
      aria-hidden
      className="flex size-4 shrink-0 items-center justify-center text-sm leading-none"
    >
      {props.style?.emoji}
    </span>
  );
}
