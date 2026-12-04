import { z } from "zod";

const text = z.string().min(1);
const texts = z.array(text);
const fullPlan = z.object({
  businessName: text, tagline: text, elevatorPitch: text, targetAudience: text, revenueModel: text, competitiveAdvantage: text,
  brandIdentity: z.object({ tone: text, colors: texts, fonts: texts, personality: text }).passthrough(),
  launchTimeline: z.array(z.object({ week: text, title: text, tasks: texts }).passthrough()),
  marketingStrategy: z.object({ channels: texts, contentIdeas: texts, launchTactics: texts, budgetAllocation: text }).passthrough(),
  financialProjection: z.object({ month1: text, month3: text, month6: text, month12: text, breakEvenTimeline: text, keyExpenses: texts }).passthrough(),
  risks: texts, nextSteps: texts,
}).passthrough();
const competitorAnalysis = z.object({
  marketOverview: text, directCompetitors: z.array(z.object({ name: text, strengths: text, weaknesses: text, pricing: text, marketShare: text }).passthrough()),
  marketGaps: texts, positioningStrategy: text, differentiators: texts, threatLevel: text,
}).passthrough();
const marketingCopy = z.object({
  headlines: texts, emailSequence: z.array(z.object({ subject: text, preview: text, body: text }).passthrough()), socialPosts: texts,
  landingPageCopy: z.object({ heroHeadline: text, heroSubheadline: text, features: texts, cta: text, testimonialTemplates: texts }).passthrough(), adCopy: texts,
}).passthrough();

export const outputSchemas = { full_plan: fullPlan, competitor_analysis: competitorAnalysis, marketing_copy: marketingCopy };
export type OutputAction = keyof typeof outputSchemas;
