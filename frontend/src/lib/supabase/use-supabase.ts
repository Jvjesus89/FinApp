"use client";

import { useEffect, useState } from "react";
import { createClient } from "./client";

export function useSupabase() {
  const [client, setClient] = useState<ReturnType<typeof createClient> | null>(null);

  useEffect(() => {
    setClient(createClient());
  }, []);

  return client;
}
