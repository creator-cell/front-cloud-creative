"use client";

import { useRouter } from "next/navigation";

export const useApiErrorHandler = () => {
  const router = useRouter();

  const handleApiError = (error: any) => {
    // Check if error has status property (from our API client)
    if (error?.status === 401) {
      // Redirect to login page with callback URL
      const callbackUrl = `${window.location.origin}${window.location.pathname}${window.location.search}`;
      router.push(`/signin?callbackUrl=${encodeURIComponent(callbackUrl)}`);
      return;
    }
    // Re-throw other errors to be handled by the component
    throw error;
  };

  return { handleApiError };
};
