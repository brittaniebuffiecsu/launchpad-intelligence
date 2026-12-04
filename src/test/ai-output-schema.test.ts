import { describe, expect, it } from "vitest";
import { outputSchemas } from "@/lib/ai-output-schema";

describe("generated business output validation", () => {
  it.each(["full_plan", "competitor_analysis", "marketing_copy"] as const)("rejects incomplete %s results", action => {
    expect(outputSchemas[action].safeParse({}).success).toBe(false);
    expect(outputSchemas[action].safeParse(null).success).toBe(false);
  });
  it("rejects arrays with the wrong value shape", () => {
    expect(outputSchemas.marketing_copy.safeParse({headlines:"not an array",emailSequence:[],socialPosts:[],landingPageCopy:{heroHeadline:"a",heroSubheadline:"b",features:[],cta:"c",testimonialTemplates:[]},adCopy:[]}).success).toBe(false);
  });
});
