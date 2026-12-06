// fork: the short request the "Close session" button puts in the composer.
// The steps themselves live in Helm: System\Agents\close-session.md, so they can be edited there.

/** Local date as YYYY-MM-DD. */
function isoDay(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export const HELM_CLOSE_SESSION_SCRIPT = String.raw`System\Agents\close-session.md`;

export function buildHelmCloseSessionPrompt(input: {
  readonly node: string | null;
  readonly title: string;
  readonly now: Date;
}): string {
  const lines = [
    String.raw`Закрий сесію за сценарієм ${HELM_CLOSE_SESSION_SCRIPT} (корінь Helm: найближча батьківська папка, що містить System\).`,
    `Вузол: ${input.node ?? "(не відомий, визнач за папкою сесії)"}`,
    `Дата: ${isoDay(input.now)}`,
    `Тема чату: ${input.title}`,
  ];
  return lines.join("\n");
}
