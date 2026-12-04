import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import Index from "@/pages/Index";

const m = vi.hoisted(() => ({ list: vi.fn(), save: vi.fn(), remove: vi.fn(), invoke: vi.fn(), toast: vi.fn(), getSession: vi.fn(), callbacks: [] as Array<(event: string, session: {user: {id: string}} | null) => void> }));
vi.mock("@/lib/customer-projects", () => ({ listProjects: m.list, saveProject: m.save, deleteProject: m.remove }));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: m.toast }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  auth: { getSession: m.getSession, onAuthStateChange: (callback: (event: string, session: {user: {id: string}} | null) => void) => { m.callbacks.push(callback); return { data: { subscription: { unsubscribe: () => { m.callbacks = m.callbacks.filter(c => c !== callback); } } } }; } },
  functions: { invoke: m.invoke },
} }));
const idea = { id: "one", name: "Booking helper", description: "Schedule bookings", problem: "Missed calls", viabilityScore: 70, profitPotential: "Unknown", timeToLaunch: "Unknown", startupCost: "Unknown", experienceNeeded: "Beginner", urgencyLevel: "medium", tags: [] };
const profile = { expertise: "beginner", interests: "repair", budget: "$100-$500", skills: "scheduling" };
const project = { id: "p1", owner_id: "a", title: idea.name, idea, profile, outputs: { full_plan: { businessName: "Booking helper", tagline: "Make time", brandIdentity: { tone: "warm" }, marketingStrategy: { channels: ["web"], contentIdeas: ["how to"] } }, competitor_analysis: null, marketing_copy: null }, created_at: "2026-01-01", updated_at: "2026-01-01" };
beforeEach(() => { vi.resetAllMocks(); m.callbacks = []; m.getSession.mockResolvedValue({ data: { session: { user: { id: "a" } } }, error: null }); m.list.mockResolvedValue([project]); m.save.mockResolvedValue(project); });
afterEach(cleanup);

it("reopens saved output and saves the same project without losing additional plan fields", async () => {
  render(<MemoryRouter><Index /></MemoryRouter>);
  fireEvent.click(screen.getByRole("button", { name: "View saved projects" }));
  fireEvent.click(await screen.findByRole("button", { name: "Booking helper" }));
  fireEvent.click(screen.getByRole("button", { name: /Full Business Plan/ }));
  expect(screen.getByText('"Make time"')).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Save project" }));
  await waitFor(() => expect(m.save).toHaveBeenCalledWith(expect.objectContaining({ outputs: expect.objectContaining({ full_plan: expect.objectContaining({ brandIdentity: { tone: "warm" }, marketingStrategy: { channels: ["web"], contentIdeas: ["how to"] } }) }) }), "p1", "2026-01-01"));
  expect(m.toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Project saved" }));
});

it("keeps the reopened plan on screen when saving fails", async () => {
  m.save.mockRejectedValue(new Error("offline"));
  render(<MemoryRouter><Index /></MemoryRouter>);
  fireEvent.click(screen.getByRole("button", { name: "View saved projects" }));
  fireEvent.click(await screen.findByRole("button", { name: "Booking helper" }));
  fireEvent.click(screen.getByRole("button", { name: /Full Business Plan/ }));
  fireEvent.click(screen.getByRole("button", { name: "Save project" }));
  await waitFor(() => expect(m.toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Could not save project" })));
  expect(screen.getByText('"Make time"')).toBeInTheDocument();
});

it("warns before leaving generated work that has not been saved", async () => {
  m.invoke.mockResolvedValue({ data: { result: { marketOverview:"Test",directCompetitors:[],marketGaps:[],positioningStrategy:"Test",differentiators:[],threatLevel:"Low" } }, error: null });
  render(<MemoryRouter><Index /></MemoryRouter>);
  fireEvent.click(screen.getByRole("button", { name: "View saved projects" }));
  fireEvent.click(await screen.findByRole("button", { name: "Booking helper" }));
  fireEvent.click(screen.getByRole("button", { name: /Competitor Analysis/ }));
  await waitFor(() => expect(m.invoke).toHaveBeenCalled());
  expect(await screen.findByText("Changes are not saved yet.")).toBeInTheDocument();
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  fireEvent.click(screen.getByRole("button", { name: /Back to ideas/ }));
  expect(confirm).toHaveBeenCalled();
  expect(screen.getByRole("heading", { name: "Booking helper" })).toBeInTheDocument();
  confirm.mockRestore();
});


it("closes the previous customer's open project when the account changes", async () => {
  render(<MemoryRouter><Index /></MemoryRouter>);
  fireEvent.click(screen.getByRole("button", { name: "View saved projects" }));
  fireEvent.click(await screen.findByRole("button", { name: "Booking helper" }));
  expect(screen.getByRole("heading", { name: "Booking helper" })).toBeInTheDocument();
  await act(async () => { for (const callback of [...m.callbacks]) callback("SIGNED_IN", { user: { id: "another-user" } }); });
  expect(screen.queryByRole("heading", { name: "Booking helper" })).not.toBeInTheDocument();
  expect(m.toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Account changed" }));
});


it("keeps the saved plan available after an incomplete competitor response", async () => {
  m.invoke.mockResolvedValue({ data: { result: { marketOverview: ["wrong shape"] } }, error: null });
  render(<MemoryRouter><Index /></MemoryRouter>);
  fireEvent.click(screen.getByRole("button", { name: "View saved projects" }));
  fireEvent.click(await screen.findByRole("button", { name: "Booking helper" }));
  fireEvent.click(screen.getByRole("button", { name: /Competitor Analysis/ }));
  await waitFor(() => expect(m.toast).toHaveBeenCalledWith(expect.objectContaining({ description: "The AI response was incomplete. Please try again." })));
  fireEvent.click(screen.getByRole("button", { name: /Full Business Plan/ }));
  expect(screen.getByText('"Make time"')).toBeInTheDocument();
});
