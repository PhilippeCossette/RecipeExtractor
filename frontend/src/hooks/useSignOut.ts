import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { authClient } from "@/lib/authClient";
import { clearSession } from "@/lib/sessionQuery";

/** Sign out, drop this user's cached data, then go to /auth. `signingOut` is true while it runs. */
export function useSignOut() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);

  async function signOut() {
    setSigningOut(true);
    await authClient.signOut();
    clearSession(queryClient);
    queryClient.clear(); // drop this user's cached recipes
    navigate({ to: "/auth" });
  }

  return { signOut, signingOut };
}
