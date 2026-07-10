/**
 * Words/phrases that mark an interactive element as potentially destructive.
 * Elements matching this list are recorded but never clicked or submitted
 * by the explorer worker.
 */
const DESTRUCTIVE_PATTERN =
  /\b(delete|remove|deactivat|disable\s+account|purchase|buy\s|checkout|pay(?:ment)?|send\s+(?:an\s+)?email|unsubscribe|cancel|archive|invite|reset\s+password|revoke|terminate|destroy|wipe|uninstall|drop\s+database)\b/i;

export interface ElementSignal {
  text?: string | null;
  ariaLabel?: string | null;
  name?: string | null;
  href?: string | null;
  title?: string | null;
}

export function isDestructiveElement(signal: ElementSignal): boolean {
  const haystacks = [
    signal.text,
    signal.ariaLabel,
    signal.name,
    signal.href,
    signal.title,
  ];
  return haystacks.some((value) => !!value && DESTRUCTIVE_PATTERN.test(value));
}

export function isDestructiveHref(href: string): boolean {
  return DESTRUCTIVE_PATTERN.test(href);
}

export { DESTRUCTIVE_PATTERN };
