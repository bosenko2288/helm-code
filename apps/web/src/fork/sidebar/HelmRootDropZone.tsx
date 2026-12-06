// fork: empty strip under the folder list; dropping a node here puts it at the end of the top level.
import { HELM_DROP_CLASS, helmDropProps } from "./helmDnd";

export function HelmRootDropZone(props: { projectKeys: readonly string[] }) {
  return (
    <li
      aria-hidden
      className={`mt-2 h-8 list-none rounded-(--control-radius) ${HELM_DROP_CLASS}`}
      {...helmDropProps({ kind: "root" }, props.projectKeys)}
    />
  );
}
