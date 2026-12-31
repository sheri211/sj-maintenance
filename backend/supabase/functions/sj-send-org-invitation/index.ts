import { handle } from "./handler.mjs";

// The Supabase gateway verifies the user's JWT (verify_jwt=true); the handler also
// resolves the token through Auth and uses that same user token for invitation RPCs.
Deno.serve((request: Request) => handle(request, Deno.env.toObject()));
