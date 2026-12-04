import { supabase } from "@/integrations/supabase/client";
import type { Database, Json } from "@/integrations/supabase/types";

export type CustomerProject = Database["public"]["Tables"]["customer_projects"]["Row"];
export type ProjectContent = { title: string; profile: Json; idea: Json; outputs: Json };

// Ownership is enforced by database policies. A missing session is surfaced as
// an error instead of presenting an empty list or pretending a write succeeded.
async function currentUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!data.user) throw new Error("Please sign in to access saved projects.");
  return data.user.id;
}

export async function listProjects(): Promise<CustomerProject[]> {
  const owner = await currentUserId();
  const { data, error } = await supabase.from("customer_projects").select("*").eq("owner_id", owner).order("updated_at", { ascending: false });
  if (error) throw error;
  return data;
}

export async function saveProject(content: ProjectContent, id?: string, lastUpdated?: string): Promise<CustomerProject> {
  const owner = await currentUserId();
  if (id && !lastUpdated) throw new Error("Cannot update without the saved project version.");
  const result = id
    ? await supabase.from("customer_projects").update(content).eq("id", id).eq("owner_id", owner).eq("updated_at", lastUpdated).select().maybeSingle()
    : await supabase.from("customer_projects").insert({ ...content, owner_id: owner }).select().single();
  if (result.error) throw result.error;
  if (!result.data) throw new Error("This project changed or is no longer available. Reopen it before saving.");
  return result.data;
}

export async function deleteProject(id: string): Promise<void> {
  const owner = await currentUserId();
  const { data, error } = await supabase.from("customer_projects").delete().eq("id", id).eq("owner_id", owner).select("id").single();
  if (error) throw error;
  if (!data) throw new Error("Project was not deleted.");
}
