import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { listProjects, deleteProject, type CustomerProject } from "@/lib/customer-projects";
import { useCustomerAuth } from "@/hooks/use-customer-auth";
import { Button } from "@/components/ui/button";

export default function SavedProjects({ onOpen }: { onOpen: (project: CustomerProject) => void }) {
  const { requireAuth, authDialog } = useCustomerAuth();
  const [projects, setProjects] = useState<CustomerProject[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const authVersion = useRef(0);
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => { authVersion.current += 1; setProjects(null); setError(""); });
    return () => subscription.unsubscribe();
  }, []);
  async function load() {
    setBusy(true); setError("");
    try {
      if (await requireAuth()) {
        const version = authVersion.current;
        const loaded = await listProjects();
        if (version === authVersion.current) setProjects(loaded);
      }
    }
    catch { setError("Could not load your projects. Please try again."); }
    finally { setBusy(false); }
  }
  async function signOut() {
    setBusy(true); setError("");
    try {
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) throw signOutError;
      setProjects(null);
    } catch { setError("Could not sign out. Please try again."); }
    finally { setBusy(false); }
  }
  async function remove(id: string) {
    if (!window.confirm("Delete this saved project? This cannot be undone.")) return;
    setBusy(true); setError("");
    try { await deleteProject(id); setProjects(current => current?.filter(p => p.id !== id) ?? null); }
    catch { setError("Could not delete this project. Please try again."); }
    finally { setBusy(false); }
  }
  return <section className="mx-auto max-w-3xl px-4 pb-10" aria-label="Saved projects">
    {authDialog}
    <Button variant="outline" disabled={busy} onClick={load}>{busy ? "Please wait…" : "View saved projects"}</Button>
    {projects !== null && <Button variant="ghost" disabled={busy} onClick={signOut}>Sign out</Button>}
    {error && <p role="alert">{error}</p>}
    {projects && (projects.length ? <ul>{projects.map(p => <li key={p.id} className="flex gap-2 items-center py-2">
      <Button variant="ghost" disabled={busy} onClick={() => onOpen(p)}>{p.title}</Button>
      <Button variant="outline" disabled={busy} onClick={() => remove(p.id)} aria-label={`Delete ${p.title}`}>Delete</Button>
    </li>)}</ul> : <p>No saved projects yet.</p>)}
  </section>;
}
