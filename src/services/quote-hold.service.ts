import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

export async function expireLapsedQuoteHolds(
  supabase: SupabaseClient<Database>,
): Promise<void> {
  const { error } = await supabase.rpc("expire_lapsed_quote_holds");
  if (error) {
    throw new Error(`Failed to expire quote holds: ${error.message}`);
  }
}
