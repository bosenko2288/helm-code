// fork: the Helm Code wordmark shown in the sidebar header in place of the T3 logo.
import type { SVGProps } from "react";

export function HelmWordmark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...props} viewBox="0 0 96 40" xmlns="http://www.w3.org/2000/svg">
      <text
        x="0"
        y="32"
        fill="currentColor"
        fontFamily="Inter, system-ui, sans-serif"
        fontSize="38"
        fontWeight="700"
        letterSpacing="-1"
      >
        {/* oxlint-disable-next-line t3code/no-untranslated-copy -- product wordmark */}
        {"Helm"}
      </text>
    </svg>
  );
}
