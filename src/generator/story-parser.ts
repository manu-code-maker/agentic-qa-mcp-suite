/**
 * Story Parser
 * Extracts structured functional requirements, acceptance criteria,
 * and edge cases from markdown User Stories.
 */

export interface AcceptanceCriterion {
  id: string;
  scenario: string;
  type: 'positive' | 'negative' | 'boundary';
  given: string[];
  when: string[];
  then: string[];
}

export interface ParsedUserStory {
  id: string;
  title: string;
  role: string;
  action: string;
  businessValue: string;
  criteria: AcceptanceCriterion[];
  targetUrl: string;
}

export class StoryParser {
  /**
   * Parse a markdown formatted User Story into an actionable structured specification
   */
  public static parse(markdownContent: string): ParsedUserStory {
    const lines = markdownContent.split('\n');

    let id = 'US-001';
    let title = 'Untitled Feature';
    let role = 'user';
    let action = 'interact with system';
    let businessValue = 'achieve goal';
    let targetUrl = '/';
    const criteria: AcceptanceCriterion[] = [];

    // Persona definition. The "As a ..., I want to ..., so that ..." sentence is usually
    // wrapped over several lines, so match it per paragraph with line breaks collapsed.
    for (const paragraph of markdownContent.split(/\r?\n\s*\r?\n/)) {
      const flat = paragraph.replace(/\s+/g, ' ').trim();
      const personaMatch = flat.match(/As an?\s+(.+?),\s*I want to\s+(.+),\s*so that\s+(.+)/i);
      if (personaMatch) {
        role = personaMatch[1].trim();
        action = personaMatch[2].trim();
        businessValue = personaMatch[3].trim().replace(/\.$/, '');
        break;
      }
    }

    let currentCriterion: Partial<AcceptanceCriterion> | null = null;
    let currentStep: 'given' | 'when' | 'then' | null = null;

    for (const rawLine of lines) {
      const line = rawLine.trim();

      // Extract Story ID and Title
      if (line.startsWith('# ')) {
        const header = line.substring(2).trim();
        const idMatch = header.match(/(US-[0-9]+|STORY-[0-9]+|REQ-[0-9]+)[:\s-]*(.*)/i);
        if (idMatch) {
          id = idMatch[1].toUpperCase();
          title = idMatch[2].trim() || header;
        } else {
          title = header;
        }
      }

      // Target URL
      if (/^\*?\*?url:\*?\*?/i.test(line)) {
        targetUrl = line.replace(/^\*?\*?url:\*?\*?\s*/i, '').replace(/[*_]/g, '').trim() || '/';
      }

      // Scenario header
      const scenarioMatch = line.match(/^###?\s*(?:Scenario|Criterio|AC)[\s0-9]*:\s*(.*)/i);
      if (scenarioMatch) {
        if (currentCriterion && currentCriterion.scenario) {
          criteria.push(this.finalizeCriterion(currentCriterion));
        }
        const scenarioTitle = scenarioMatch[1].trim();
        const isNegative = /error|invalid|fail|rechaz|fallo|bloque/i.test(scenarioTitle);
        const isBoundary = /limit|max|min|borde|boundary|excede/i.test(scenarioTitle);

        currentCriterion = {
          id: `AC-${criteria.length + 1}`,
          scenario: scenarioTitle,
          type: isNegative ? 'negative' : isBoundary ? 'boundary' : 'positive',
          given: [],
          when: [],
          then: []
        };
        currentStep = null;
        continue;
      }

      // Given / When / Then steps
      if (currentCriterion) {
        if (/^[-*]?\s*\*\*Given\*\*/i.test(line) || /^[-*]?\s*Given\s+/i.test(line)) {
          currentStep = 'given';
          const text = line.replace(/^[-*]?\s*\*\*Given\*\*\s*/i, '').replace(/^[-*]?\s*Given\s+/i, '').trim();
          if (text) currentCriterion.given?.push(text);
        } else if (/^[-*]?\s*\*\*When\*\*/i.test(line) || /^[-*]?\s*When\s+/i.test(line)) {
          currentStep = 'when';
          const text = line.replace(/^[-*]?\s*\*\*When\*\*\s*/i, '').replace(/^[-*]?\s*When\s+/i, '').trim();
          if (text) currentCriterion.when?.push(text);
        } else if (/^[-*]?\s*\*\*Then\*\*/i.test(line) || /^[-*]?\s*Then\s+/i.test(line)) {
          currentStep = 'then';
          const text = line.replace(/^[-*]?\s*\*\*Then\*\*\s*/i, '').replace(/^[-*]?\s*Then\s+/i, '').trim();
          if (text) currentCriterion.then?.push(text);
        } else if (/^[-*]?\s*\*\*And\*\*/i.test(line) || /^[-*]?\s*And\s+/i.test(line)) {
          const text = line.replace(/^[-*]?\s*\*\*And\*\*\s*/i, '').replace(/^[-*]?\s*And\s+/i, '').trim();
          if (text && currentStep && currentCriterion[currentStep]) {
            currentCriterion[currentStep]?.push(text);
          }
        }
      }
    }

    if (currentCriterion && currentCriterion.scenario) {
      criteria.push(this.finalizeCriterion(currentCriterion));
    }

    // Fallback if no explicit Gherkin scenarios were found
    if (criteria.length === 0) {
      criteria.push({
        id: 'AC-1',
        scenario: `Verify that ${role} can ${action}`,
        type: 'positive',
        given: [`user navigates to "${targetUrl}"`],
        when: [`user performs ${action}`],
        then: [`system responds according to: "${businessValue}"`]
      });
    }

    return {
      id,
      title,
      role,
      action,
      businessValue,
      criteria,
      targetUrl
    };
  }

  private static finalizeCriterion(partial: Partial<AcceptanceCriterion>): AcceptanceCriterion {
    return {
      id: partial.id || 'AC-1',
      scenario: partial.scenario || 'Default Verification',
      type: partial.type || 'positive',
      given: partial.given && partial.given.length > 0 ? partial.given : ['user is on the target page'],
      when: partial.when && partial.when.length > 0 ? partial.when : ['action is executed'],
      then: partial.then && partial.then.length > 0 ? partial.then : ['expected state is verified']
    };
  }
}
