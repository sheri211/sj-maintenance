// Deploy:  supabase functions deploy sj-ai --no-verify-jwt   (the handler authenticates callers itself)
import { handle } from "./handler.mjs";

Deno.serve((request: Request) => handle(request, Deno.env.toObject()));
