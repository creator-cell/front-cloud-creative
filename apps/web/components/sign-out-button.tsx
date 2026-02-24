"use client";

import { signOut } from "next-auth/react";
import { Button } from "@/components/ui/button";

export const SignOutButton = () => (
  <Button
    variant="ghost"
    onClick={async () => {
      const apiBase =
        process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4004";

      // Clear child API session cookie (creative_session)
      await fetch(`${apiBase}/auth/logout`, {
        method: "POST",
        credentials: "include"
      }).catch(() => {});

      // Clear NextAuth session (if any)
      await signOut({ redirect: false }).catch(() => {});

      // Redirect to child app landing page
      window.location.replace("/signin");
    }}
  >
    Sign out
  </Button>
);
