import { FunctionsHttpError } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { aiErrorMessage } from "@/lib/ai-error-message";

describe("AI errors", () => {
  it("explains the request limit instead of displaying a generic HTTP error", () => {
    expect(aiErrorMessage(new FunctionsHttpError(new Response(null, {status: 429})))).toMatch(/request limit/i);
  });
  it("explains temporary unavailability without exposing backend details", () => {
    expect(aiErrorMessage(new FunctionsHttpError(new Response(null, {status: 503})))).toMatch(/temporarily unavailable/i);
    expect(aiErrorMessage(new FunctionsHttpError(new Response("private detail", {status: 500})))).not.toContain("private detail");
  });
});
