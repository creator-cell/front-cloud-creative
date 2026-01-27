"use client";

import { Button } from "@/components/ui/button";

export const SignOutButton = () => (
  <Button
    variant="ghost"
    onClick={async () => {
      const apiBase =
        process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4004";
      await fetch(`${apiBase}/auth/logout`, {
        method: "POST",
        credentials: "include"
      });
      window.location.replace("/");
    }}
  >
    Sign out
  </Button>
);
