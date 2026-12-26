import { NextResponse } from "next/server";
import { jsonError, requireUser } from "@/lib/http";
import { AppError } from "@/lib/security";
import { executeMcpTool, TOOL_DEFINITIONS } from "@/mcp/tools";

/**
 * HTTP JSON-RPC / direct tool-call endpoint for the 8 required Twiggy MCP tools.
 * Strictly requires a valid Bearer token or session cookie.
 */
export async function GET() {
  return NextResponse.json({
    server: "twiggy-genie-mcp",
    version: "1.0.0",
    tools: TOOL_DEFINITIONS,
  });
}

export async function POST(req: Request) {
  try {
    const user = await requireUser(req);
    const body = (await req.json()) as {
      jsonrpc?: string;
      id?: string | number | null;
      method?: string;
      params?: { name?: string; arguments?: unknown };
      tool?: string;
      arguments?: unknown;
    };

    // Standard JSON-RPC 2.0 MCP methods
    if (body.jsonrpc === "2.0" || body.method) {
      if (body.method === "tools/list") {
        return NextResponse.json({
          jsonrpc: "2.0",
          id: body.id ?? null,
          result: { tools: TOOL_DEFINITIONS },
        });
      }
      if (body.method === "tools/call") {
        const toolName = body.params?.name;
        if (!toolName) {
          throw new AppError("Missing params.name for tools/call", 400, "INVALID_PARAMS");
        }
        try {
          const result = executeMcpTool(user, toolName, body.params?.arguments ?? {});
          return NextResponse.json({
            jsonrpc: "2.0",
            id: body.id ?? null,
            result: {
              content: [{ type: "text", text: JSON.stringify(result) }],
              structuredContent: result,
            },
          });
        } catch (err) {
          const payload =
            err instanceof AppError
              ? { error: err.message, code: err.code, details: err.details }
              : { error: err instanceof Error ? err.message : "Tool failed" };
          return NextResponse.json({
            jsonrpc: "2.0",
            id: body.id ?? null,
            result: {
              isError: true,
              content: [{ type: "text", text: JSON.stringify(payload) }],
              structuredContent: payload,
            },
          });
        }
      }
      throw new AppError(`Unsupported MCP method: ${body.method}`, 400, "METHOD_NOT_FOUND");
    }

    // Convenience direct REST shape: { tool, arguments }
    if (!body.tool) {
      throw new AppError("Provide either MCP JSON-RPC { method, params } or { tool, arguments }.", 400, "INVALID_REQUEST");
    }
    const result = executeMcpTool(user, body.tool, body.arguments ?? {});
    return NextResponse.json({ tool: body.tool, result });
  } catch (err) {
    return jsonError(err);
  }
}
