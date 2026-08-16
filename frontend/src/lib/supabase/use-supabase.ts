"use client";

import { useEffect, useState } from "react";
import { createClient } from "./client";

export function useSupabase() {
  const [client, setClient] = useState<ReturnType<typeof createClient> | null>(null);

  useEffect(() => {
    try {
      setClient(createClient());
    } catch {
      setClient(null);
    }
  }, []);

  return client;
}
