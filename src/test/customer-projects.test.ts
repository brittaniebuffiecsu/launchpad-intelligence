import { beforeEach, describe, expect, it, vi } from "vitest";
import { deleteProject, listProjects, saveProject } from "@/lib/customer-projects";

const mocks = vi.hoisted(() => ({ getUser: vi.fn(), from: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { getUser: mocks.getUser }, from: mocks.from } }));

beforeEach(() => { vi.resetAllMocks(); mocks.getUser.mockResolvedValue({ data: { user: { id: "owner-a" } }, error: null }); });

describe("customer project access", () => {
  it("requires sign-in rather than returning an empty project list", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });
    await expect(listProjects()).rejects.toThrow("Please sign in");
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it("includes the authenticated owner when creating a project", async () => {
    const single = vi.fn().mockResolvedValue({ data: { id: "new" }, error: null });
    const select = vi.fn().mockReturnValue({ single });
    const insert = vi.fn().mockReturnValue({ select });
    mocks.from.mockReturnValue({ insert });
    const content = { title: "Idea", profile: {}, idea: {}, outputs: {} };
    await expect(saveProject(content)).resolves.toEqual({ id: "new" });
    expect(insert).toHaveBeenCalledWith({ ...content, owner_id: "owner-a" });
  });
  it("does not claim an inaccessible project was deleted", async () => {
    const single = vi.fn().mockResolvedValue({ data: null, error: new Error("No matching row") });
    const select = vi.fn().mockReturnValue({ single });
    const eq = vi.fn().mockReturnThis();
    const chain = { eq, select };
    mocks.from.mockReturnValue({ delete: vi.fn().mockReturnValue(chain) });
    await expect(deleteProject("other-project")).rejects.toThrow("No matching row");
    expect(eq).toHaveBeenCalledWith("owner_id", "owner-a");
  });
  it("rejects a stale save instead of overwriting a newer version", async () => {
    const maybeSingle = vi.fn().mockResolvedValue({ data: null, error: null });
    const select = vi.fn().mockReturnValue({ maybeSingle });
    const eq = vi.fn().mockReturnThis();
    mocks.from.mockReturnValue({ update: vi.fn().mockReturnValue({ eq, select }) });
    await expect(saveProject({ title: "Idea", profile: {}, idea: {}, outputs: {} }, "p1", "old-version"))
      .rejects.toThrow("changed or is no longer available");
    expect(eq).toHaveBeenCalledWith("updated_at", "old-version");
    expect(eq).toHaveBeenCalledWith("owner_id", "owner-a");
  });

});
