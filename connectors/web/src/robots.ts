export type RobotsRule = { readonly allow: boolean; readonly path: string };

export type RobotsPolicy = {
  isAllowed(pathWithQuery: string): boolean;
};

/**
 * Parser für robots.txt: wählt die spezifischste passende User-Agent-Gruppe
 * (oder `*`), unterstützt Allow/Disallow, Kommentare und Longest-Match
 * (bei Gleichstand gewinnt Allow).
 */
export function parseRobotsTxt(text: string, userAgent: string): RobotsPolicy {
  const productToken = userAgent.split('/')[0]?.trim().toLowerCase() ?? '*';
  const groups: Array<{ agents: string[]; rules: RobotsRule[] }> = [];
  let current: { agents: string[]; rules: RobotsRule[] } | null = null;
  let lastWasUserAgent = false;

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, '').trim();
    if (line === '') continue;
    const colon = line.indexOf(':');
    if (colon === -1) continue;
    const field = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();
    if (field === 'user-agent') {
      if (current === null || !lastWasUserAgent) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasUserAgent = true;
      continue;
    }
    lastWasUserAgent = false;
    if (current === null) continue;
    if (field === 'allow' || field === 'disallow') {
      // Leeres Disallow bedeutet „nichts verboten“ und wird nicht als Regel gespeichert.
      if (value === '') continue;
      current.rules.push({ allow: field === 'allow', path: value });
    }
  }

  const specific = groups.filter((group) =>
    group.agents.some((agent) => agent !== '*' && productToken.includes(agent)),
  );
  const wildcard = groups.filter((group) => group.agents.includes('*'));
  const selected = specific.length > 0 ? specific : wildcard;
  const rules = selected.flatMap((group) => group.rules);

  return {
    isAllowed(pathWithQuery: string): boolean {
      const path = pathWithQuery === '' ? '/' : pathWithQuery;
      let best: RobotsRule | null = null;
      for (const rule of rules) {
        const matches = rule.path.endsWith('$')
          ? path === rule.path.slice(0, -1)
          : path.startsWith(rule.path);
        if (!matches) continue;
        if (
          best === null ||
          rule.path.length > best.path.length ||
          (rule.path.length === best.path.length && rule.allow && !best.allow)
        ) {
          best = rule;
        }
      }
      return best === null ? true : best.allow;
    },
  };
}
