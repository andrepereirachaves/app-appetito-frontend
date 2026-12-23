import { NextRequest, NextResponse } from 'next/server';
import { backendFetch, getBackendUrl } from '@/lib/backend-url';

/**
 * POST /api/ai-chat/{restaurantId}
 * Server-side SSE proxy for the LangGraph AI chat endpoint.
 * Keeps the backend URL hidden from the browser.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ restaurantId: string }> }) {
  const { restaurantId } = await params;
  const backendUrl = getBackendUrl();
  if (!backendUrl) {
    return NextResponse.json({ error: 'Backend unavailable' }, { status: 503 });
  }

  const body = await request.text();

  let backendRes: Response;
  try {
    backendRes = await backendFetch(
      `${backendUrl}/ai/chat/${encodeURIComponent(restaurantId)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
      },
    );
  } catch {
    return NextResponse.json({ error: 'Backend unavailable' }, { status: 503 });
  }

  if (!backendRes.ok) {
    const errText = await backendRes.text();
    return new NextResponse(errText, { status: backendRes.status });
  }

  // Pipe the SSE stream through to the client
  return new NextResponse(backendRes.body, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'X-Accel-Buffering': 'no',
    },
  });
}
