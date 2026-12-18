#!/usr/bin/env node
/**
 * Agentic QA Command Line Interface
 */

import { Command } from 'commander';
import * as fs from 'fs';
import * as path from 'path';
import { StoryParser } from './generator/story-parser.js';
import { PlaywrightGenerator } from './generator/playwright-generator.js';
import { DataSynthesizer } from './synth/data-synthesizer.js';
import { SelfHealer } from './healing/self-healer.js';
import { QaMcpServer } from './mcp/qa-mcp-server.js';
import { runGuard } from './guard/agents-guard.js';

const program = new Command();

program
  .name('agentic-qa')
  .description('Autonomous Agentic QA & Test Generation Suite powered by MCP, Playwright and AI')
  .version('1.0.0');

// =========================================================================
// COMMAND: generate
// =========================================================================
program
  .command('generate')
  .description('Generate Playwright test suite from a User Story markdown specification')
  .requiredOption('-s, --story <path>', 'Path to markdown user story file')
  .option('-o, --out <path>', 'Output path for generated test spec file')
  .option('--base-url <url>', 'Base URL for environment', 'http://localhost:3000')
  .action((options) => {
    try {
      const fullPath = path.resolve(process.cwd(), options.story);
      if (!fs.existsSync(fullPath)) {
        console.error(`❌ Error: Story file not found at ${fullPath}`);
        process.exit(1);
      }

      const content = fs.readFileSync(fullPath, 'utf-8');
      console.log(`🔍 [Agentic QA] Parsing specification from: ${options.story}`);
      
      const parsed = StoryParser.parse(content);
      console.log(`📌 Story Identified: [${parsed.id}] ${parsed.title}`);
      console.log(`   - Persona: ${parsed.role}`);
      console.log(`   - Criteria Count: ${parsed.criteria.length} scenarios (Positive/Negative/Boundary)`);

      const specCode = PlaywrightGenerator.generateSpec(parsed, { baseUrl: options.baseUrl });
      const cov = PlaywrightGenerator.coverage(parsed);
      console.log(`   - Mapped to code: ${cov.whenMapped}/${cov.whenTotal} When, ${cov.thenMapped}/${cov.thenTotal} Then (the rest is flagged UNMAPPED in the output)`);

      if (options.out) {
        const outPath = path.resolve(process.cwd(), options.out);
        fs.mkdirSync(path.dirname(outPath), { recursive: true });
        fs.writeFileSync(outPath, specCode, 'utf-8');
        console.log(`✨ [SUCCESS] Playwright test suite generated at:\n   👉 ${outPath}`);
      } else {
        console.log('\n--- GENERATED PLAYWRIGHT SPECIFICATION ---');
        console.log(specCode);
      }
    } catch (err: any) {
      console.error(`❌ Generation failed:`, err.message);
      process.exit(1);
    }
  });

// =========================================================================
// COMMAND: synthesize
// =========================================================================
program
  .command('synthesize')
  .description('Generate synthetic test data fixtures (customers, checkout baskets)')
  .option('-t, --type <type>', 'Data entity type (customer | basket)', 'customer')
  .option('-c, --count <number>', 'Number of records to generate', '1')
  .option('-l, --locale <locale>', 'Locale code (e.g. es_ES, en_US)', 'es_ES')
  .action((options) => {
    const count = parseInt(options.count, 10) || 1;
    console.log(`🎲 [Agentic QA] Synthesizing ${count} ${options.type}(s) [locale: ${options.locale}]...\n`);

    const results = [];
    for (let i = 0; i < count; i++) {
      if (options.type === 'basket') {
        results.push(DataSynthesizer.generateBasket());
      } else {
        results.push(DataSynthesizer.generateCustomer({ locale: options.locale }));
      }
    }

    console.log(JSON.stringify(results, null, 2));
    console.log(`\n✅ Generated ${results.length} valid dataset(s). Ready for pipeline injection.`);
  });

// =========================================================================
// COMMAND: heal
// =========================================================================
program
  .command('heal')
  .description('Propose resilient Playwright locators for a broken or fragile selector')
  .requiredOption('--selector <selector>', 'The broken or flaky selector')
  .option('--tag <tagName>', 'HTML tag name (e.g. button, input, a)')
  .option('--text <text>', 'Visible inner text content')
  .option('--aria <label>', 'ARIA label or accessible name')
  .option('--testid <id>', 'Data-testid attribute')
  .action((options) => {
    console.log(`🩹 [Agentic QA Self-Healing Engine] Analyzing selector: "${options.selector}"...\n`);

    const recommendations = SelfHealer.heal({
      brokenSelector: options.selector,
      tagName: options.tag,
      innerText: options.text,
      ariaLabel: options.aria,
      dataTestId: options.testid
    });

    console.log(`Found ${recommendations.length} resilient locator alternative(s):\n`);

    recommendations.forEach((rec, idx) => {
      console.log(`Option ${idx + 1}: Confidence: ${rec.confidenceScore}% [Strategy: ${rec.strategy}]`);
      console.log(`  👉 Code: ${rec.playwrightCode}`);
      console.log(`  💡 Reason: ${rec.reasoning}\n`);
    });
  });

// =========================================================================
// COMMAND: mcp
// =========================================================================
program
  .command('mcp')
  .description('Start Model Context Protocol (MCP) server for AI assistants')
  .action(() => {
    QaMcpServer.start();
  });

// =========================================================================
// COMMAND: guard
// =========================================================================
program
  .command('guard')
  .description('Check *.spec.ts files against the machine-verifiable rules of AGENTS.md')
  .option('-r, --root <path>', 'Directory to scan', '.')
  .option('--exit-code <code>', 'Exit code on violations (2 = blocking feedback for a Claude Code hook)', '1')
  .action((options) => {
    const { files, violations } = runGuard(path.resolve(process.cwd(), options.root));
    if (violations.length === 0) {
      console.log(`✅ [AGENTS.md guard] ${files} spec file(s) checked, no violations.`);
      return;
    }
    // stderr: a Claude Code hook feeds it back to the agent so it can fix the code
    for (const v of violations) {
      console.error(`${v.file}:${v.line}  ${v.rule}\n    ${v.text}`);
    }
    console.error(`\n❌ [AGENTS.md guard] ${violations.length} violation(s) in ${files} spec file(s). See AGENTS.md.`);
    process.exit(parseInt(options.exitCode, 10) || 1);
  });

program.parse(process.argv);

