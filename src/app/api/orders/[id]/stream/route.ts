import { getViewerUser, jsonError } from "@/lib/http";
import { getOrderById } from "@/lib/services/orders.service";

export const dynamic = "force-dynamic";

/**
 * Server-Sent Events (SSE) stream for live order tracking updates.
 * Streams real database state whenever status or updated_at changes.
 */
export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const user = await getViewerUser(req);
    // Validate ownership before opening SSE stream
    const initialOrder = getOrderById(user, id);

    const encoder = new TextEncoder();
    let timer: ReturnType<typeof setInterval> | null = null;
    let lastUpdated = initialOrder.updated_at;
    let lastStatus = initialOrder.status;

    const stream = new ReadableStream({
      start(controller) {
        const send = (event: string, data: unknown) => {
          try {
            controller.enqueue(
              encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
            );
          } catch {
            // Stream closed
          }
        };

        send("order", initialOrder);

        timer = setInterval(() => {
          try {
            const latest = getOrderById(user, id);
            if (latest.updated_at !== lastUpdated || latest.status !== lastStatus) {
              lastUpdated = latest.updated_at;
              lastStatus = latest.status;
              send("order", latest);
            } else {
              send("ping", { ts: Date.now() });
            }
            if (latest.status === "DELIVERED" || latest.status === "CANCELLED") {
              if (timer) clearInterval(timer);
            }
          } catch {
            if (timer) clearInterval(timer);
            try {
              controller.close();
            } catch {
              // ignore
            }
          }
        }, 2000);
      },
      cancel() {
        if (timer) clearInterval(timer);
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch (err) {
    return jsonError(err);
  }
}
