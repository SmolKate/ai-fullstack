// Setup type definitions for built-in Supabase Runtime APIs
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "jsr:@supabase/server@^1";

/**
 * Ping-pong: returns whatever message was passed in the query string.
 *
 * GET /functions/v1/ping-pong?message=hello
 * -> 200 { "message": "hello" }
 *
 * `auth: "none"` — open endpoint: no JWT or API key required.
 */
export default {
  fetch: withSupabase({ auth: "none" }, async (req) => {
    const { searchParams } = new URL(req.url);
    const message = searchParams.get("message");

    if (!message) {
      return Response.json(
        { error: "Missing query parameter: use ?message=<text>" },
        { status: 400 },
      );
    }

    return Response.json({ message });
  }),
};
