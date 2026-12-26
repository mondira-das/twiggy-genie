import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { verifyToken } from "@/lib/services/auth.service";
import { AppError } from "@/lib/security";
import { executeMcpTool, TOOL_DEFINITIONS } from "./tools";

function resolveStdioUser() {
  const token = process.env.TWIGGY_BEARER_TOKEN;
  if (!token) {
    throw new AppError(
      "TWIGGY_BEARER_TOKEN env var is required to run the stdio MCP server. Mint one via POST /api/eval/token.",
      401,
      "MISSING_TOKEN"
    );
  }
  const user = verifyToken(token);
  if (!user) {
    throw new AppError("Invalid or expired TWIGGY_BEARER_TOKEN.", 401, "INVALID_TOKEN");
  }
  return user;
}

const server = new Server(
  { name: "twiggy-genie-mcp", version: "1.0.0" },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: TOOL_DEFINITIONS,
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  try {
    const user = resolveStdioUser();
    const result = executeMcpTool(
      user,
      request.params.name,
      request.params.arguments ?? {}
    );
    return {
      content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
    };
  } catch (err) {
    const payload =
      err instanceof AppError
        ? { error: err.message, code: err.code, details: err.details }
        : { error: err instanceof Error ? err.message : "Tool execution failed" };
    return {
      isError: true,
      content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
    };
  }
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("Twiggy MCP server failed:", err);
  process.exit(1);
});
