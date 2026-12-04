import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SavedProjects from "@/components/SavedProjects";
const mocks = vi.hoisted(() => ({ list: vi.fn(), remove: vi.fn(), requireAuth: vi.fn(), signOut: vi.fn(), callback: { current: null as null | (() => void) } }));
vi.mock("@/lib/customer-projects", () => ({ listProjects: mocks.list, deleteProject: mocks.remove }));
vi.mock("@/hooks/use-customer-auth", () => ({ useCustomerAuth: () => ({ requireAuth: mocks.requireAuth, authDialog: null }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { signOut: mocks.signOut, onAuthStateChange: (cb: () => void) => { mocks.callback.current = cb; return { data: { subscription: { unsubscribe: vi.fn() } } }; } } } }));
beforeEach(() => { vi.resetAllMocks(); mocks.requireAuth.mockResolvedValue(true); mocks.signOut.mockResolvedValue({error:null}); mocks.list.mockResolvedValue([{ id: "p1", title: "My idea" }]); });
afterEach(cleanup);
describe("saved project controls", () => {
  it("loads and opens the selected saved project", async () => {
    const open = vi.fn(); render(<SavedProjects onOpen={open} />);
    fireEvent.click(screen.getByRole("button", { name: "View saved projects" }));
    fireEvent.click(await screen.findByRole("button", { name: "My idea" }));
    expect(open).toHaveBeenCalledWith(expect.objectContaining({ id: "p1" }));
  });
  it("reports a load error without displaying an empty list", async () => {
    mocks.list.mockRejectedValue(new Error("offline")); render(<SavedProjects onOpen={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "View saved projects" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load");
    expect(screen.queryByText("No saved projects yet.")).not.toBeInTheDocument();
  });
  it("drops an old account's pending list when the account changes", async () => {
    let finish!: (value: unknown) => void;
    mocks.list.mockReturnValue(new Promise(resolve => { finish = resolve; }));
    render(<SavedProjects onOpen={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "View saved projects" }));
    await waitFor(() => expect(mocks.list).toHaveBeenCalled());
    await act(async () => { mocks.callback.current?.(); finish([{ id: "old", title: "Old account" }]); });
    await waitFor(() => expect(screen.getByRole("button", { name: "View saved projects" })).toBeEnabled());
    expect(screen.queryByText("Old account")).not.toBeInTheDocument();
  });
  it("signs out and clears the saved project list", async () => {
    render(<SavedProjects onOpen={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "View saved projects" }));
    await screen.findByRole("button", { name: "My idea" });
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    await waitFor(() => expect(screen.queryByText("My idea")).not.toBeInTheDocument());
    expect(mocks.signOut).toHaveBeenCalledOnce();
  });

});
