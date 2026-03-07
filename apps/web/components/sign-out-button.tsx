"use client";

import { signOut } from "next-auth/react";
import { Button } from "@/components/ui/button";

const CHILD_API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4004";

// Derive the Core backend logout URL from the authorize URL env var
// e.g. "http://localhost:4007/oauth/authorize" → "http://localhost:4007/oauth/logout"
const CORE_LOGOUT_URL = (() => {
  const authorizeUrl =
    process.env.NEXT_PUBLIC_PARENT_AUTHORIZE_URL ??
    "http://localhost:4007/oauth/authorize";
  return authorizeUrl.replace(/\/oauth\/authorize$/, "/oauth/logout");
})();

export const SignOutButton = () => (
  <Button
    variant="ghost"
    onClick={async () => {
      // 1. Clear the child app's session cookie
      await fetch(`${CHILD_API_BASE}/auth/logout`, {
        method: "POST",
        credentials: "include",
      }).catch(() => {});

      // 2. Clear the Core parent session cookie so the next login
      //    cannot silently reuse the old session
      await fetch(CORE_LOGOUT_URL, {
        method: "POST",
        credentials: "include",
      }).catch(() => {});

      // 3. Clear NextAuth session (if any)
      await signOut({ redirect: false }).catch(() => {});

      // 4. Redirect to sign-in with ?logout=true so the page
      //    does not auto-open the OAuth dialog
      window.location.replace("/signin?logout=true");
    }}
  >
    Sign out
  </Button>
);
