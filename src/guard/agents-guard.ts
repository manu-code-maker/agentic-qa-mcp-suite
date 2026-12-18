/**
 * AGENTS.md Guard
 * Deterministic check of the machine-verifiable rules of the constitution (AGENTS.md)
 * on Playwright spec files. It runs in CI and as a Claude Code hook after every edit,
 * so a rule is enforced whether the change comes from a person or from an agent.
 *
 * It is a line/regex scanner, not a TypeScript parser: it favours simple, explainable
 * rules over completeness. Rules that need judgement stay in code review.
 */

import * as fs from 'fs';
import * as path from 'path';

export interface GuardViolation {
  file: string;
  line: number;
  rule: string;
  text: string;
}

interface LineRule {
  id: string;
  pattern: RegExp;
}

const LINE_RULES: LineRule[] = [
  { id: "WON'T: page.waitForTimeout() (use web-first assertions)", pattern: /\bwaitForTimeout\s*\(/ },
  { id: "WON'T: XPath locator", pattern: /\blocator\(\s*['"`](\/\/|\(\/\/|xpath=|\.\.\/)/ },
  { id: "WON'T: raw CSS class selector", pattern: /\blocator\(\s*['"`]\s*([a-z][\w-]*)?\.[A-Za-z_-]/ },
  { id: 'MUST: import test/expect from src/fixtures/test-options, not @playwright/test', pattern: /import\s*\{[^}]*\b(test|expect)\b[^}]*\}\s*from\s*['"]@playwright\/test['"]/ },
  { id: "WON'T: hardcoded credential (resolve it from process.env)", pattern: /\b(password|passwd|token|secret|apiKey)\s*[:=]\s*['"`][^'"`\s]{3,}['"`]/i }
];

const POM_INSTANTIATION = /\bnew\s+[A-Z]\w*Page\s*\(/;
const ASSERTION = /\bexpect\s*\(/;

/** Character ranges [start, end) of the balanced bracket block that opens at or after `from`. */
function blockRange(source: string, from: number, open: '(' | '{', close: ')' | '}'): [number, number] | null {
  const start = source.indexOf(open, from);
  if (start === -1) return null;
  let depth = 0;
  for (let i = start; i < source.length; i++) {
    if (source[i] === open) depth++;
    else if (source[i] === close && --depth === 0) return [start, i + 1];
  }
  return [start, source.length];
}

function ranges(source: string, opener: RegExp, open: '(' | '{', close: ')' | '}'): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (const m of source.matchAll(opener)) {
    const r = blockRange(source, (m.index ?? 0) + m[0].length - 1, open, close);
    if (r) out.push(r);
  }
  return out;
}

const inside = (offset: number, rs: Array<[number, number]>) => rs.some(([s, e]) => offset >= s && offset < e);

/** Checks one spec file's source. `file` is only used for reporting. */
export function checkSpecSource(source: string, file = '<spec>'): GuardViolation[] {
  const violations: GuardViolation[] = [];
  // Page Objects may only be built inside fixture definitions: test.extend(...)
  const fixtureBlocks = ranges(source, /\.extend\s*(<[^>]*>)?\s*\(/g, '(', ')');
  // Page Object classes must not contain assertions
  const classBlocks = ranges(source, /\bclass\s+\w+[^{]*\{/g, '{', '}');

  let offset = 0;
  source.split('\n').forEach((text, i) => {
    const report = (rule: string) => violations.push({ file, line: i + 1, rule, text: text.trim() });
    const code = text.replace(/(^|\s)\/\/.*$/, ''); // ignore line comments, keep '//' inside strings (XPath)
    for (const rule of LINE_RULES) {
      if (rule.pattern.test(code)) report(rule.id);
    }
    const pom = code.match(POM_INSTANTIATION);
    if (pom && !inside(offset + (pom.index ?? 0), fixtureBlocks)) {
      report('MUST: inject Page Objects as fixtures (test.extend), never `new XxxPage()` in tests or hooks');
    }
    const assertion = code.match(ASSERTION);
    if (assertion && inside(offset + (assertion.index ?? 0), classBlocks)) {
      report("WON'T: assertions (expect) inside a Page Object class");
    }
    offset += text.length + 1;
  });
  return violations;
}

const IGNORED_DIRS = new Set(['node_modules', '.git', 'dist', 'test-results', 'playwright-report', 'blob-report']);

/** Recursively lists *.spec.ts files under `root`. */
export function findSpecFiles(root: string): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!IGNORED_DIRS.has(entry.name)) walk(path.join(dir, entry.name));
      } else if (entry.name.endsWith('.spec.ts')) {
        out.push(path.join(dir, entry.name));
      }
    }
  };
  walk(root);
  return out.sort();
}

export function runGuard(root: string): { files: number; violations: GuardViolation[] } {
  const files = findSpecFiles(root);
  const violations = files.flatMap(f =>
    checkSpecSource(fs.readFileSync(f, 'utf-8'), path.relative(root, f).split(path.sep).join('/'))
  );
  return { files: files.length, violations };
}
