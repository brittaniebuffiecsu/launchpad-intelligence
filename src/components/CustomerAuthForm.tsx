import { useId, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function CustomerAuthForm({ onAuthenticated }: { onAuthenticated: () => void }) {
  const id = useId();
  const submitting = useRef(false);
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const { data, error: authError } = mode === "signup"
        ? await supabase.auth.signUp({ email: email.trim(), password, options: { data: { full_name: name.trim() } } })
        : await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (authError) throw authError;
      if (data.session) {
        setPassword("");
        onAuthenticated();
      } else if (mode === "signup") {
        setPassword("");
        setMode("signin");
        setNotice("Check your email for a confirmation link, then return here to sign in. Your current work will stay open in this tab.");
      } else {
        setError("Sign-in did not finish. Please try again.");
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "We couldn't connect. Please try again.");
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" aria-label={mode === "signin" ? "Sign in" : "Create account"}>
      {notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {mode === "signup" && <div className="space-y-2">
        <Label htmlFor={`${id}-name`}>Full name</Label>
        <Input id={`${id}-name`} autoComplete="name" value={name} onChange={e => setName(e.target.value)} required disabled={busy} />
      </div>}
      <div className="space-y-2">
        <Label htmlFor={`${id}-email`}>Email</Label>
        <Input id={`${id}-email`} type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required disabled={busy} />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${id}-password`}>Password</Label>
        <Input id={`${id}-password`} type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} value={password} onChange={e => setPassword(e.target.value)} required minLength={mode === "signup" ? 8 : undefined} disabled={busy} />
      </div>
      <Button type="submit" className="w-full" disabled={busy}>
        {busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
      </Button>
      <Button type="button" variant="ghost" className="w-full" disabled={busy} onClick={() => {
        setMode(mode === "signin" ? "signup" : "signin"); setError(""); setNotice(""); setPassword("");
      }}>
        {mode === "signin" ? "New here? Create an account" : "Already have an account? Sign in"}
      </Button>
    </form>
  );
}
