/**
 * Self-Healing Locator Engine with Stagehand Action Caching
 * Analyzes fragile or broken selectors and proposes resilient locator strategies
 * based on the Accessibility Tree and semantic attributes.
 * Implements intelligent caching for $0 LLM cost on subsequent runs.
 */

import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { lit } from '../generator/step-mapper.js';

export interface BrokenSelectorContext {
  brokenSelector: string;
  tagName?: string;
  innerText?: string;
  ariaLabel?: string;
  dataTestId?: string;
  placeholder?: string;
  role?: string;
  cacheKey?: string;
}

export interface HealedLocatorRecommendation {
  originalSelector: string;
  strategy: 'role' | 'testid' | 'label' | 'placeholder' | 'text' | 'css-semantic' | 'cached';
  playwrightCode: string;
  confidenceScore: number; // 0 to 100
  reasoning: string;
  isFromCache?: boolean;
}

export class SelfHealer {
  /**
   * Location of the action cache. Defaults to a file next to this module (independent of the
   * current working directory); override with AGENTIC_QA_CACHE or by assigning this property.
   */
  public static cachePath: string = process.env.AGENTIC_QA_CACHE
    ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../agentic/cache/locator-cache.json');

  /**
   * Evaluates a selector with intelligent cache-first lookup.
   */
  public static getOrHeal(context: BrokenSelectorContext): HealedLocatorRecommendation {
    // 1. Check action cache if key provided
    if (context.cacheKey) {
      const cached = this.readCache(context.cacheKey);
      if (cached) {
        return {
          originalSelector: context.brokenSelector,
          strategy: 'cached',
          playwrightCode: cached.playwrightCode,
          confidenceScore: cached.confidenceScore,
          reasoning: `Reused cached locator resolved on ${cached.cachedAt ?? cached.lastVerified ?? 'an unknown date'}; it is not re-validated against the live page. No resolution cost.`,
          isFromCache: true
        };
      }
    }

    // 2. Cache miss or explicit broken healing triggered
    const recommendations = this.heal(context);
    const topPick = recommendations[0];
    if (!topPick) {
      throw new Error('Not enough context to heal this selector: provide tagName, text, ariaLabel or dataTestId.');
    }

    // 3. Persist top recommendation to cache if key provided
    if (context.cacheKey && topPick) {
      this.writeCache(context.cacheKey, {
        playwrightCode: topPick.playwrightCode,
        strategy: topPick.strategy,
        confidenceScore: topPick.confidenceScore,
        cachedAt: new Date().toISOString()
      });
    }

    return topPick;
  }

  /**
   * Evaluates a broken selector and generates ranked resilient Playwright locator replacements.
   */
  public static heal(context: BrokenSelectorContext): HealedLocatorRecommendation[] {
    const recommendations: HealedLocatorRecommendation[] = [];

    // Strategy 1: Data Test ID (Highest determinism if available)
    if (context.dataTestId) {
      recommendations.push({
        originalSelector: context.brokenSelector,
        strategy: 'testid',
        playwrightCode: `page.getByTestId(${lit(context.dataTestId)})`,
        confidenceScore: 98,
        reasoning: 'Explicit data-testid attribute guarantees isolation from styling and DOM layout changes.'
      });
    }

    // Strategy 2: ARIA Role + Name (Accessibility Tree - Recommended by Playwright Core)
    const inferredRole = context.role || this.inferRoleFromTag(context.tagName);
    const accessibleName = context.ariaLabel || context.innerText;

    if (inferredRole && accessibleName) {
      const cleanName = accessibleName.trim().replace(/\s+/g, ' ');
      recommendations.push({
        originalSelector: context.brokenSelector,
        strategy: 'role',
        playwrightCode: `page.getByRole(${lit(inferredRole)}, { name: /${this.escapeRegex(cleanName)}/i })`,
        confidenceScore: 94,
        reasoning: 'Matches how assistive technologies and human users perceive the element.'
      });
    }

    // Strategy 3: Form Field Label
    if (context.ariaLabel || context.placeholder) {
      const labelText = context.ariaLabel || context.placeholder;
      recommendations.push({
        originalSelector: context.brokenSelector,
        strategy: 'label',
        playwrightCode: `page.getByLabel(/${this.escapeRegex(labelText!)}/i)`,
        confidenceScore: 89,
        reasoning: 'Associates directly with visible form control labels or placeholders.'
      });
    }

    // Strategy 4: Visible Text Content
    if (context.innerText && context.innerText.length < 50) {
      const cleanText = context.innerText.trim();
      recommendations.push({
        originalSelector: context.brokenSelector,
        strategy: 'text',
        playwrightCode: `page.getByText(${lit(cleanText)}, { exact: true })`,
        confidenceScore: 80,
        reasoning: 'Direct textual match for static UI indicators and alerts.'
      });
    }

    // Strategy 5: Semantic CSS Fallback
    if (context.tagName) {
      recommendations.push({
        originalSelector: context.brokenSelector,
        strategy: 'css-semantic',
        playwrightCode: `page.locator(${lit(`${context.tagName}:has-text(${JSON.stringify(context.innerText || '')})`)})`,
        confidenceScore: 65,
        reasoning: 'Scoped tag locator with text constraint fallback.'
      });
    }

    // Sort by confidence score descending
    return recommendations.sort((a, b) => b.confidenceScore - a.confidenceScore);
  }

  private static inferRoleFromTag(tagName?: string): string | null {
    if (!tagName) return null;
    const tag = tagName.toLowerCase();
    switch (tag) {
      case 'button': return 'button';
      case 'a': return 'link';
      case 'input': return 'textbox';
      case 'select': return 'combobox';
      case 'h1':
      case 'h2':
      case 'h3': return 'heading';
      case 'table': return 'table';
      case 'ul':
      case 'ol': return 'list';
      default: return null;
    }
  }

  private static escapeRegex(text: string): string {
    return text.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&');
  }

  private static readCache(key: string): any | null {
    try {
      if (fs.existsSync(this.cachePath)) {
        const data = JSON.parse(fs.readFileSync(this.cachePath, 'utf-8'));
        return data[key] || null;
      }
    } catch {
      // Return null on read error
    }
    return null;
  }

  private static writeCache(key: string, value: any): void {
    try {
      let data: Record<string, any> = {};
      if (fs.existsSync(this.cachePath)) {
        data = JSON.parse(fs.readFileSync(this.cachePath, 'utf-8'));
      } else {
        fs.mkdirSync(path.dirname(this.cachePath), { recursive: true });
      }
      data[key] = value;
      fs.writeFileSync(this.cachePath, JSON.stringify(data, null, 2), 'utf-8');
    } catch {
      // Ignore cache write failures in read-only environments
    }
  }
}
