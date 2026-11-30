"use server";

import { getSessionClient } from "@/lib/clients";

/**
 * The signed-in client's own name, email and phone at studio `tenantId`, for the booking form right
 * after signing in (the session itself carries no phone). Null for anyone else.
 */
export async function signedInClientContact(tenantId: string): Promise<{ name: string; email: string; phone: string } | null> {
  const client = await getSessionClient(tenantId);
  return client ? { name: client.name, email: client.email, phone: client.phone ?? "" } : null;
}
