import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import CustomerAuthForm from "@/components/CustomerAuthForm";
import Auth from "@/pages/Auth";
import Index from "@/pages/Index";
import BuildBusinessView from "@/components/BuildBusinessView";
import { useCustomerAuth } from "@/hooks/use-customer-auth";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(), signIn: vi.fn(), signUp: vi.fn(), invoke: vi.fn(), toast: vi.fn(), action: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  auth: { getSession: mocks.getSession, signInWithPassword: mocks.signIn, signUp: mocks.signUp, onAuthStateChange: () => ({ data: { subscription: { unsubscribe: vi.fn() } } }) },
  functions: { invoke: mocks.invoke },
} }));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: mocks.toast }) }));

function signIn() {
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "founder@example.com" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "test-password-only" } });
  fireEvent.submit(screen.getByRole("form", { name: "Sign in" }));
}

function Harness() {
  const { requireAuth, authDialog } = useCustomerAuth();
  return <>{authDialog}<button onClick={async () => { if (await requireAuth()) mocks.action(); }}>Generate</button></>;
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.getSession.mockResolvedValue({ data: { session: null }, error: null });
  mocks.signIn.mockResolvedValue({ data: { session: { user: { id: "customer" } } }, error: null });
});
afterEach(cleanup);

describe("customer authentication", () => {
  it("keeps a customer's entered profile through canceled sign-in, retry, and AI failure", async () => {
    mocks.invoke.mockResolvedValue({ data: null, error: new Error("AI temporarily unavailable") });
    render(<MemoryRouter><Index /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: "Generate Business Ideas" }));
    fireEvent.click(screen.getByRole("button", { name: /Beginner New to/ }));
    fireEvent.click(screen.getByRole("button", { name: /Minimal investment/ }));
    fireEvent.change(screen.getByPlaceholderText(/AI technology, health/), { target: { value: "Repair services" } });
    fireEvent.change(screen.getByPlaceholderText(/marketing, coding/), { target: { value: "Scheduling" } });
    fireEvent.click(screen.getByRole("button", { name: "Generate Business Ideas" }));
    await screen.findByRole("dialog");
    expect(mocks.invoke).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByPlaceholderText(/AI technology, health/)).toHaveValue("Repair services");
    fireEvent.click(screen.getByRole("button", { name: "Generate Business Ideas" }));
    await screen.findByRole("dialog");
    signIn();
    await waitFor(() => expect(mocks.invoke).toHaveBeenCalledOnce());
    expect(mocks.invoke).toHaveBeenCalledWith("generate-ideas", { body: {
      profile: { expertise: "beginner", budget: "$100-$500", interests: "Repair services", skills: "Scheduling" },
      mode: "generate", userIdea: "",
    } });
    await waitFor(() => expect(screen.getByPlaceholderText(/AI technology, health/)).toHaveValue("Repair services"));
    expect(screen.getByPlaceholderText(/marketing, coding/)).toHaveValue("Scheduling");
  });

  it("requires a real session before resuming the pending action", async () => {
    render(<Harness />);
    fireEvent.click(screen.getByText("Generate"));
    await screen.findByRole("dialog");
    expect(mocks.action).not.toHaveBeenCalled();
    signIn();
    await waitFor(() => expect(mocks.action).toHaveBeenCalledTimes(1));
    expect(mocks.signIn).toHaveBeenCalledWith({ email: "founder@example.com", password: "test-password-only" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("allows an existing signed-in customer to continue without another login", async () => {
    mocks.getSession.mockResolvedValue({ data: { session: { user: { id: "customer" } } }, error: null });
    render(<Harness />);
    fireEvent.click(screen.getByText("Generate"));
    await waitFor(() => expect(mocks.action).toHaveBeenCalledOnce());
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(mocks.signIn).not.toHaveBeenCalled();
  });

  it("does not run a canceled action after a late login response", async () => {
    let complete!: (result: unknown) => void;
    mocks.signIn.mockImplementation(() => new Promise(resolve => { complete = resolve; }));
    render(<Harness />);
    fireEvent.click(screen.getByText("Generate"));
    await screen.findByRole("dialog");
    signIn();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    fireEvent.click(screen.getByText("Generate"));
    await screen.findByRole("dialog");
    await act(async () => { complete({ data: { session: { user: { id: "customer" } } }, error: null }); });
    await waitFor(() => expect(mocks.signIn).toHaveBeenCalledOnce());
    expect(mocks.action).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("keeps confirmation-required signups at sign-in without running AI", async () => {
    mocks.signUp.mockResolvedValue({ data: { session: null }, error: null });
    render(<Harness />);
    fireEvent.click(screen.getByText("Generate"));
    await screen.findByRole("dialog");
    fireEvent.click(screen.getByText("New here? Create an account"));
    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Test Founder" } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "founder@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "test-password-only" } });
    fireEvent.submit(screen.getByRole("form", { name: "Create account" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Check your email");
    expect(mocks.action).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Password")).toHaveValue("");
    signIn();
    await waitFor(() => expect(mocks.action).toHaveBeenCalledOnce());
  });

  it("shows failures and lets the customer retry", async () => {
    mocks.signIn.mockRejectedValueOnce(new Error("Connection interrupted"));
    const authenticated = vi.fn();
    render(<CustomerAuthForm onAuthenticated={authenticated} />);
    signIn();
    expect(await screen.findByRole("alert")).toHaveTextContent("Connection interrupted");
    expect(authenticated).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /^Sign in$/ })).toBeEnabled();
    signIn();
    await waitFor(() => expect(authenticated).toHaveBeenCalledOnce());
  });

  it("does not silently proceed when session lookup fails", async () => {
    mocks.getSession.mockRejectedValue(new Error("offline"));
    render(<Harness />);
    fireEvent.click(screen.getByText("Generate"));
    await waitFor(() => expect(mocks.toast).toHaveBeenCalled());
    expect(mocks.action).not.toHaveBeenCalled();
  });

  it.each([undefined, { returnTo: "https://untrusted.example" }])("returns ordinary customers home and rejects external redirects (%j)", async state => {
    render(<MemoryRouter initialEntries={[{ pathname: "/auth", state }]}><Routes>
      <Route path="/auth" element={<Auth />} /><Route path="/" element={<p>Customer home</p>} />
      <Route path="/admin" element={<p>Admin home</p>} />
    </Routes></MemoryRouter>);
    signIn();
    expect(await screen.findByText("Customer home")).toBeInTheDocument();
    expect(screen.queryByText("Admin home")).not.toBeInTheDocument();
  });

  it("retains the explicit admin destination for the role-protected page", async () => {
    render(<MemoryRouter initialEntries={[{ pathname: "/auth", state: { returnTo: "/admin" } }]}><Routes>
      <Route path="/auth" element={<Auth />} /><Route path="/admin" element={<p>Admin role check</p>} />
    </Routes></MemoryRouter>);
    signIn();
    expect(await screen.findByText("Admin role check")).toBeInTheDocument();
  });

  it("preserves the chosen business while an expired session signs in again", async () => {
    const idea = { id: "idea-1", name: "Repair booking", description: "Appointment support", problem: "Missed calls", viabilityScore: 60, profitPotential: "Unverified", timeToLaunch: "TBD", startupCost: "TBD", experienceNeeded: "Beginner", urgencyLevel: "medium" as const, tags: [] };
    const profile = { expertise: "beginner", interests: "local services", budget: "500", skills: "operations" };
    mocks.invoke.mockResolvedValue({ data: null, error: new Error("Provider unavailable") });
    render(<BuildBusinessView idea={idea} profile={profile} onBack={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /Full Business Plan/ }));
    await screen.findByRole("dialog");
    expect(mocks.invoke).not.toHaveBeenCalled();
    signIn();
    await waitFor(() => expect(mocks.invoke).toHaveBeenCalledWith("build-business", { body: { idea, profile, action: "full_plan" } }));
    expect(screen.getByRole("heading", { name: "Repair booking" })).toBeInTheDocument();
    await waitFor(() => expect(mocks.toast).toHaveBeenCalled());
  });
  it("reports a clipboard failure instead of claiming the plan was copied", async () => {
    const idea = { id: "1", name: "Test idea", description: "Test", problem: "Test", viabilityScore: 1, profitPotential: "Unknown", timeToLaunch: "Unknown", startupCost: "Unknown", experienceNeeded: "Unknown", urgencyLevel: "medium" as const, tags: [] };
    const profile = { expertise: "", interests: "", budget: "", skills: "" };
    mocks.getSession.mockResolvedValue({ data: { session: { user: { id: "customer" } } }, error: null });
    mocks.invoke.mockResolvedValue({ data: { result: { businessName:"Test plan", tagline:"Test", elevatorPitch:"Test", targetAudience:"Test", revenueModel:"Test", competitiveAdvantage:"Test", brandIdentity:{tone:"Test",colors:[],fonts:[],personality:"Test"}, launchTimeline:[], marketingStrategy:{channels:[],contentIdeas:[],launchTactics:[],budgetAllocation:"Test"}, financialProjection:{month1:"Test",month3:"Test",month6:"Test",month12:"Test",breakEvenTimeline:"Test",keyExpenses:[]},risks:[],nextSteps:[] } }, error: null });
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: vi.fn().mockRejectedValue(new Error("denied")) } });
    render(<BuildBusinessView idea={idea} profile={profile} onBack={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /Full Business Plan/ }));
    fireEvent.click(await screen.findByRole("button", { name: /Copy Full Plan/ }));
    await waitFor(() => expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Copy failed" })));
    expect(mocks.toast).not.toHaveBeenCalledWith(expect.objectContaining({ title: "Copied!" }));
  });

  it("keeps the entered profile when an AI response is malformed", async () => {
    mocks.getSession.mockResolvedValue({ data: { session: { user: { id: "customer" } } }, error: null });
    mocks.invoke.mockResolvedValue({ data: { ideas: [{ name: "Incomplete" }] }, error: null });
    render(<MemoryRouter><Index /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: "Generate Business Ideas" }));
    fireEvent.click(screen.getByRole("button", { name: /Beginner New to/ }));
    fireEvent.click(screen.getByRole("button", { name: /Minimal investment/ }));
    fireEvent.change(screen.getByPlaceholderText(/AI technology, health/), { target: { value: "Repair services" } });
    fireEvent.click(screen.getByRole("button", { name: "Generate Business Ideas" }));
    await waitFor(() => expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ description: "The AI response was incomplete. Please try again." })));
    expect(screen.getByPlaceholderText(/AI technology, health/)).toHaveValue("Repair services");
    expect(screen.queryByText("Incomplete")).not.toBeInTheDocument();
  });

  it("retains existing ideas when generating more fails", async () => {
    const idea = { id:"one", name:"Existing idea", description:"Description", problem:"Problem", viabilityScore:60, profitPotential:"Unknown", timeToLaunch:"Unknown", startupCost:"Unknown", experienceNeeded:"Beginner", urgencyLevel:"medium", tags:[] };
    mocks.getSession.mockResolvedValue({ data: { session: { user: { id: "customer" } } }, error: null });
    mocks.invoke.mockResolvedValueOnce({ data: { ideas: [idea] }, error: null }).mockResolvedValueOnce({ data: { ideas: null }, error: null });
    render(<MemoryRouter><Index /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: "Generate Business Ideas" }));
    fireEvent.click(screen.getByRole("button", { name: /Beginner New to/ }));
    fireEvent.click(screen.getByRole("button", { name: /Minimal investment/ }));
    fireEvent.change(screen.getByPlaceholderText(/AI technology, health/), { target: { value: "Repair services" } });
    fireEvent.click(screen.getByRole("button", { name: "Generate Business Ideas" }));
    expect(await screen.findByText("Existing idea")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Generate More" }));
    await waitFor(() => expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ description: "The AI response was incomplete. Please try again." })));
    expect(screen.getByText("Existing idea")).toBeInTheDocument();
  });

});
