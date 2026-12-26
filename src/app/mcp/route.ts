
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

import { requireUser } from "@/lib/http";
import { AppError } from "@/lib/security";
import { executeMcpTool, TOOL_DEFINITIONS } from "@/mcp/tools";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function handleMcpRequest(req: Request): Promise<Response> {
  try {
    // Authenticate every incoming request.
    const user = await requireUser(req);

    // Create a fresh MCP server for this stateless request.
    const server = new Server(
      { name: "twiggy-genie-mcp", version: "1.0.0" },
      { capabilities: { tools: {} } }
    );

    server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: TOOL_DEFINITIONS,
    }));

    server.setRequestHandler(CallToolRequestSchema, async (request) => {
      try {
        const result = await executeMcpTool(
          user,
          request.params.name,
          request.params.arguments ?? {}
        );

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(result, null, 2),
            },
          ],
        };
      } catch (err) {
        const payload =
          err instanceof AppError
            ? {
                error: err.message,
                code: err.code,
                details: err.details,
              }
            : {
                error:
                  err instanceof Error
                    ? err.message
                    : "Tool execution failed",
              };

        return {
          isError: true,
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(payload, null, 2),
            },
          ],
        };
      }
    });

    const transport =
      new WebStandardStreamableHTTPServerTransport({
        sessionIdGenerator: undefined,
      });

    await server.connect(transport);

    return await transport.handleRequest(req);
  } catch (err) {
    const status =
      err instanceof AppError && typeof err.status === "number"
        ? err.status
        : 500;

    return new Response(
      JSON.stringify({
        error: err instanceof Error ? err.message : "MCP request failed",
        code: err instanceof AppError ? err.code : "MCP_ERROR",
      }),
      {
        status,
        headers: {
          "Content-Type": "application/json",
        },
      }
    );
  }
}

export async function GET(req: Request) {
  return handleMcpRequest(req);
}

export async function POST(req: Request) {
  return handleMcpRequest(req);
}

export async function DELETE(req: Request) {
  return handleMcpRequest(req);
}
