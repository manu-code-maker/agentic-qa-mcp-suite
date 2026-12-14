/**
 * Model Context Protocol (MCP) Server for QA Automation
 * Exposes QA engineering tools and test generators to AI coding assistants (Claude Code, Cursor, Antigravity).
 * Implements JSON-RPC 2.0 communication over standard I/O.
 */

import { pathToFileURL } from 'url';
import { StoryParser } from '../generator/story-parser.js';
import { PlaywrightGenerator } from '../generator/playwright-generator.js';
import { DataSynthesizer } from '../synth/data-synthesizer.js';
import { SelfHealer } from '../healing/self-healer.js';

interface JsonRpcRequest {
  jsonrpc: '2.0';
  id?: string | number;
  method: string;
  params?: any;
}

interface JsonRpcResponse {
  jsonrpc: '2.0';
  id: string | number;
  result?: any;
  error?: { code: number; message: string; data?: any };
}

export class QaMcpServer {
  public static readonly TOOLS = [
    {
      name: 'generate_playwright_suite',
      description: 'Generates a robust, production-ready Playwright TypeScript test suite from a markdown User Story with Page Object Model.',
      inputSchema: {
        type: 'object',
        properties: {
          storyMarkdown: { type: 'string', description: 'The raw markdown content of the user story including acceptance criteria.' },
          baseUrl: { type: 'string', description: 'Optional base URL for the target environment.' }
        },
        required: ['storyMarkdown']
      }
    },
    {
      name: 'synthesize_test_data',
      description: 'Generates schema-valid, realistic synthetic data (customers, checkout baskets) to prevent test database depletion.',
      inputSchema: {
        type: 'object',
        properties: {
          type: { type: 'string', enum: ['customer', 'basket'], description: 'Data entity type to synthesize.' },
          count: { type: 'number', description: 'Number of records to generate (default: 1).' },
          locale: { type: 'string', description: 'Locale for realistic names and addresses (default: es_ES).' }
        },
        required: ['type']
      }
    },
    {
      name: 'heal_broken_selector',
      description: 'Analyzes a failed or fragile selector and recommends resilient Playwright locator replacements using the Accessibility Tree.',
      inputSchema: {
        type: 'object',
        properties: {
          brokenSelector: { type: 'string', description: 'The failed selector (e.g. #old-btn, //div[3]/button).' },
          tagName: { type: 'string', description: 'HTML tag of the element (e.g. button, input, a).' },
          innerText: { type: 'string', description: 'Visible text content of the element.' },
          ariaLabel: { type: 'string', description: 'ARIA label or accessible name if known.' },
          dataTestId: { type: 'string', description: 'Data test id attribute if available.' }
        },
        required: ['brokenSelector']
      }
    }
  ];

  /**
   * Start the MCP server listening on stdio
   */
  public static start() {
    process.stdin.setEncoding('utf-8');

    let buffer = '';
    process.stdin.on('data', chunk => {
      buffer += chunk;
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const request = JSON.parse(line) as JsonRpcRequest;
          // JSON-RPC notifications (no id) must not receive a response
          if (request.id === undefined || request.id === null) continue;
          const response = this.handleRequest(request);
          process.stdout.write(JSON.stringify(response) + '\n');
        } catch (err: any) {
          process.stdout.write(JSON.stringify({
            jsonrpc: '2.0',
            id: null,
            error: { code: -32700, message: 'Parse error', data: err.message }
          }) + '\n');
        }
      }
    });

    // Output server ready notification to stderr to keep stdout clean for JSON-RPC
    console.error('[Agentic QA MCP Server] Listening on stdio. Tools registered: 3');
  }

  public static handleRequest(request: JsonRpcRequest): JsonRpcResponse {
    const { id, method, params } = request;

    switch (method) {
      case 'initialize':
        return {
          jsonrpc: '2.0',
          id: id as string | number,
          result: {
            protocolVersion: params?.protocolVersion ?? '2024-11-05',
            capabilities: { tools: {} },
            serverInfo: { name: 'agentic-qa-mcp-suite', version: '1.0.0' }
          }
        };

      case 'ping':
        return { jsonrpc: '2.0', id: id as string | number, result: {} };

      case 'tools/list':
        return {
          jsonrpc: '2.0',
          id: id as string | number,
          result: { tools: this.TOOLS }
        };

      case 'tools/call':
        try {
          const output = this.executeTool(params?.name, params?.arguments ?? {});
          return {
            jsonrpc: '2.0',
            id: id as string | number,
            result: { content: [{ type: 'text', text: JSON.stringify(output, null, 2) }] }
          };
        } catch (err: any) {
          return {
            jsonrpc: '2.0',
            id: id as string | number,
            result: { isError: true, content: [{ type: 'text', text: err.message }] }
          };
        }

      default:
        return {
          jsonrpc: '2.0',
          id: id as string | number,
          error: { code: -32601, message: `Method not found: ${method}` }
        };
    }
  }

  private static executeTool(name: string, args: any): any {
    switch (name) {
      case 'generate_playwright_suite': {
        const parsed = StoryParser.parse(args.storyMarkdown);
        const specCode = PlaywrightGenerator.generateSpec(parsed, { baseUrl: args.baseUrl });
        return {
          storyId: parsed.id,
          title: parsed.title,
          testCount: parsed.criteria.length,
          generatedCode: specCode
        };
      }

      case 'synthesize_test_data': {
        const count = args.count || 1;
        const results = [];
        for (let i = 0; i < count; i++) {
          if (args.type === 'basket') {
            results.push(DataSynthesizer.generateBasket());
          } else {
            results.push(DataSynthesizer.generateCustomer({ locale: args.locale }));
          }
        }
        return { count: results.length, data: results };
      }

      case 'heal_broken_selector': {
        const recommendations = SelfHealer.heal({
          brokenSelector: args.brokenSelector,
          tagName: args.tagName,
          innerText: args.innerText,
          ariaLabel: args.ariaLabel,
          dataTestId: args.dataTestId
        });
        return { recommendations };
      }

      default:
        throw new Error(`Tool not found: ${name}`);
    }
  }
}

// Auto-start if executed directly via CLI
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  QaMcpServer.start();
}
