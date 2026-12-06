// fork: coloured guide lines that run from a project folder down through its chats.

/**
 * One 2px vertical line per nesting level, drawn inside a sidebar row that is `relative`.
 * `ownTop` starts the last line part-way down, for a folder header whose own line begins under its icon.
 */
export function HelmRails(props: { colors: readonly string[]; ownTop?: string | undefined }) {
  if (props.colors.length === 0) return null;
  const lines = props.colors.map((color, level) => ({
    color,
    level,
    isOwn: level === props.colors.length - 1,
  }));
  return (
    <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0">
      {lines.map((line) => (
        <span
          key={line.level}
          className="absolute bottom-0 w-0.5 rounded-full opacity-80"
          style={{
            left: `calc(var(--sidebar-row-content-inset) + 0.5rem + ${line.level}rem - 1px)`,
            top: line.isOwn && props.ownTop !== undefined ? props.ownTop : 0,
            backgroundColor: line.color,
          }}
        />
      ))}
    </span>
  );
}
