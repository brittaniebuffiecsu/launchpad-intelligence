import { aiErrorMessage } from "@/lib/ai-error-message";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import SavedProjects from "@/components/SavedProjects";
import type { CustomerProject } from "@/lib/customer-projects";
import { useCustomerAuth } from "@/hooks/use-customer-auth";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import Hero from "../components/Hero";
import UserProfileForm from "../components/UserProfileForm";
import IdeaValidator from "../components/IdeaValidator";
import GeneratedIdeas from "../components/GeneratedIdeas";
import LoadingState from "../components/LoadingState";
import BuildBusinessView from "../components/BuildBusinessView";

type AppStep = "hero" | "profile-generate" | "profile-validate" | "validator" | "loading" | "results" | "build";

interface UserProfile {
  expertise: string;
  interests: string;
  budget: string;
  skills: string;
}

interface BusinessIdea {
  id: string;
  name: string;
  description: string;
  problem: string;
  viabilityScore: number;
  profitPotential: string;
  timeToLaunch: string;
  startupCost: string;
  experienceNeeded: string;
  urgencyLevel: "critical" | "high" | "medium";
  tags: string[];
}

const ideaSchema = z.object({ id: z.string(), name: z.string(), description: z.string(), problem: z.string(), viabilityScore: z.number(), profitPotential: z.string(), timeToLaunch: z.string(), startupCost: z.string(), experienceNeeded: z.string(), urgencyLevel: z.enum(["critical", "high", "medium"]), tags: z.array(z.string()) });
const profileSchema = z.object({ expertise: z.string(), interests: z.string(), budget: z.string(), skills: z.string() });
const planSchema = z.object({ businessName: z.string().optional(), tagline: z.string().optional(), elevatorPitch: z.string().optional(), targetAudience: z.string().optional(), revenueModel: z.string().optional(), competitiveAdvantage: z.string().optional(), launchTimeline: z.array(z.object({week: z.string().optional(), title: z.string().optional(), tasks: z.array(z.string()).optional()})).optional(), marketingStrategy: z.object({channels: z.array(z.string()).optional(), launchTactics: z.array(z.string()).optional(), budgetAllocation: z.string().optional()}).optional(), financialProjection: z.object({month1: z.string().optional(), month3: z.string().optional(), month6: z.string().optional(), month12: z.string().optional(), breakEvenTimeline: z.string().optional(), keyExpenses: z.array(z.string()).optional()}).optional(), risks: z.array(z.string()).optional(), nextSteps: z.array(z.string()).optional() }).passthrough();
const competitorSchema = z.object({marketOverview: z.string().optional(), threatLevel: z.string().optional(), directCompetitors: z.array(z.object({name: z.string().optional(), strengths: z.string().optional(), weaknesses: z.string().optional(), pricing: z.string().optional(), marketShare: z.string().optional()})).optional(), marketGaps: z.array(z.string()).optional(), differentiators: z.array(z.string()).optional(), positioningStrategy: z.string().optional()}).passthrough();
const marketingSchema = z.object({headlines: z.array(z.string()).optional(), landingPageCopy: z.object({heroHeadline: z.string().optional(), heroSubheadline: z.string().optional(), features: z.array(z.string()).optional(), cta: z.string().optional()}).optional(), socialPosts: z.array(z.string()).optional(), emailSequence: z.array(z.object({subject: z.string().optional(), preview: z.string().optional(), body: z.string().optional()})).optional(), adCopy: z.array(z.string()).optional()}).passthrough();
const outputsSchema = z.object({full_plan: planSchema.nullish(), competitor_analysis: competitorSchema.nullish(), marketing_copy: marketingSchema.nullish()});

const Index = () => {
  const [step, setStep] = useState<AppStep>("hero");
  const [mode, setMode] = useState<"generate" | "validate">("generate");
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [ideas, setIdeas] = useState<BusinessIdea[]>([]);
  const [selectedIdea, setSelectedIdea] = useState<BusinessIdea | null>(null);
  const [userIdea, setUserIdea] = useState("");
  const [savedId, setSavedId] = useState<string>();
  const [savedVersion, setSavedVersion] = useState<string>();
  const [savedOwner, setSavedOwner] = useState<string>();
  const [savedOutputs, setSavedOutputs] = useState<z.infer<typeof outputsSchema>>();
  const { toast } = useToast();
  const { requireAuth, authDialog } = useCustomerAuth();
  const generating = useRef(false);

  useEffect(() => {
    if (!savedOwner) return;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || (event === "SIGNED_IN" && session?.user.id !== savedOwner)) {
        setSelectedIdea(null); setUserProfile(null); setSavedId(undefined); setSavedVersion(undefined); setSavedOutputs(undefined); setSavedOwner(undefined); setStep("hero");
        toast({ title: "Account changed", description: "The previous account's project was closed. Unsaved changes were not saved.", variant: "destructive" });
      }
    });
    return () => subscription.unsubscribe();
  }, [savedOwner, toast]);

  const generateIdeas = async (profile: UserProfile, ideaMode: "generate" | "validate", idea?: string) => {
    if (generating.current) return;
    generating.current = true;
    const previousStep = step;
    try {
      if (!await requireAuth()) return;
      setStep("loading");
      const { data, error } = await supabase.functions.invoke("generate-ideas", {
        body: { profile, mode: ideaMode, userIdea: idea || "" },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      const validated = z.array(ideaSchema).min(1).safeParse(data?.ideas);
      if (!validated.success) throw new Error("The AI response was incomplete. Please try again.");
      setIdeas(validated.data as BusinessIdea[]);
      setStep("results");
    } catch (e: unknown) {
      console.error("AI generation error:", e);
      toast({ title: "Generation Failed", description: aiErrorMessage(e), variant: "destructive" });
      setStep(previousStep === "results" ? "results" : ideaMode === "generate" ? "profile-generate" : "validator");
    } finally {
      generating.current = false;
    }
  };

  const handleGenerateClick = () => { setMode("generate"); setStep("profile-generate"); };
  const handleValidateClick = () => { setMode("validate"); setStep("profile-validate"); };

  const handleProfileSubmit = (profile: UserProfile) => {
    setUserProfile(profile);
    if (mode === "generate") generateIdeas(profile, "generate");
    else setStep("validator");
  };

  const handleIdeaValidate = (idea: string) => {
    setUserIdea(idea);
    if (userProfile) generateIdeas(userProfile, "validate", idea);
  };

  const handleSelectIdea = (idea: BusinessIdea) => {
    setSavedId(undefined); setSavedVersion(undefined); setSavedOutputs(undefined); setSavedOwner(undefined);
    setSelectedIdea(idea);
    setStep("build");
  };

  const openSaved = (project: CustomerProject) => {
    const idea = ideaSchema.safeParse(project.idea), profile = profileSchema.safeParse(project.profile), outputs = outputsSchema.safeParse(project.outputs);
    if (!idea.success || !profile.success || !outputs.success) { toast({ title: "Could not open project", description: "This saved project has an unsupported format.", variant: "destructive" }); return; }
    setSelectedIdea(idea.data as BusinessIdea); setUserProfile(profile.data as UserProfile); setSavedId(project.id); setSavedVersion(project.updated_at); setSavedOwner(project.owner_id); setSavedOutputs(project.outputs as unknown as z.infer<typeof outputsSchema>); setStep("build");
  };

  const handleRegenerate = () => {
    if (userProfile) generateIdeas(userProfile, mode, mode === "validate" ? userIdea : undefined);
  };

  const handleBack = () => {
    switch (step) {
      case "profile-generate":
      case "profile-validate":
        setStep("hero"); break;
      case "validator":
        setStep("profile-validate"); break;
      case "build":
        setStep(savedId ? "hero" : "results"); break;
      case "results":
        setStep(mode === "generate" ? "profile-generate" : "validator"); break;
      default:
        setStep("hero");
    }
  };

  return (
    <main className="min-h-screen bg-background">
      {authDialog}
      {step === "hero" && <><Hero onGenerateClick={handleGenerateClick} onValidateClick={handleValidateClick} /><SavedProjects onOpen={openSaved} /></>}
      {(step === "profile-generate" || step === "profile-validate") && <UserProfileForm initialProfile={userProfile} mode={mode} onSubmit={handleProfileSubmit} onBack={handleBack} />}
      {step === "validator" && userProfile && <IdeaValidator initialIdea={userIdea} userProfile={userProfile} onValidate={handleIdeaValidate} onBack={handleBack} />}
      {step === "loading" && <LoadingState message={mode === "generate" ? "Discovering Your Perfect Business..." : "Analyzing Your Idea..."} />}
      {step === "results" && <GeneratedIdeas ideas={ideas} onSelectIdea={handleSelectIdea} onRegenerate={handleRegenerate} onBack={handleBack} />}
      {step === "build" && selectedIdea && userProfile && <BuildBusinessView key={savedId ?? selectedIdea.id} idea={selectedIdea} profile={userProfile} onBack={handleBack} projectId={savedId} projectUpdatedAt={savedVersion} initialOutputs={savedOutputs ? { full_plan: savedOutputs.full_plan ?? undefined, competitor_analysis: savedOutputs.competitor_analysis ?? undefined, marketing_copy: savedOutputs.marketing_copy ?? undefined } : undefined} />}
    </main>
  );
};

export default Index;
