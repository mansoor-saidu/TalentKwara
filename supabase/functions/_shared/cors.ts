export const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

export class EdgeError extends Error {
  constructor(
    message: string,
    public status = 400,
    public code = "REQUEST_FAILED",
  ) {
    super(message);
  }
}

export function errorResponse(err: unknown): Response {
  if (err instanceof EdgeError) {
    return jsonResponse({ error: err.message, code: err.code }, err.status);
  }
  return jsonResponse(
    {
      error: "Something went wrong while processing this request. Your saved work is unchanged.",
      code: "INTERNAL_ERROR",
    },
    500,
  );
}
