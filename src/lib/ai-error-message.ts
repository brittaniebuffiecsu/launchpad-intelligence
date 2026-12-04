import { FunctionsHttpError } from "@supabase/supabase-js";

export function aiErrorMessage(error: unknown): string {
  if (error instanceof FunctionsHttpError && error.context instanceof Response) {
    if (error.context.status === 429) return "You've reached the AI request limit. Please try again later.";
    if (error.context.status === 503) return "AI service is temporarily unavailable. Please try again later.";
    return "AI generation failed. Please try again.";
  }
  return error instanceof Error ? error.message : "AI generation failed. Please try again.";
}
