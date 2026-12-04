import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import CustomerAuthForm from "@/components/CustomerAuthForm";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";

// Preserve the in-progress profile/idea while signing in. Every AI request
// continues to be authenticated independently by the backend.
export function useCustomerAuth() {
  const [open, setOpen] = useState(false);
  const pending = useRef<{ promise: Promise<boolean>; resolve: (allowed: boolean) => void } | null>(null);
  const mounted = useRef(true);
  const { toast } = useToast();

  const finish = useCallback((allowed: boolean) => {
    const request = pending.current;
    pending.current = null;
    if (mounted.current) setOpen(false);
    request?.resolve(allowed);
  }, []);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; finish(false); };
  }, [finish]);

  const requireAuth = useCallback(async () => {
    try {
      const { data, error } = await supabase.auth.getSession();
      if (!mounted.current) return false;
      if (error) throw error;
      if (data.session) return true;
      if (!pending.current) {
        let resolve!: (allowed: boolean) => void;
        const promise = new Promise<boolean>(done => { resolve = done; });
        pending.current = { promise, resolve };
        setOpen(true);
      }
      return pending.current.promise;
    } catch {
      if (mounted.current) toast({ title: "Couldn't check sign-in", description: "Please try again. Your current work is still here.", variant: "destructive" });
      return false;
    }
  }, [toast]);

  const activeRequest = pending.current;
  return {
    requireAuth,
    authDialog: <Dialog open={open} onOpenChange={next => { if (!next) finish(false); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Sign in to continue</DialogTitle>
          <DialogDescription>Your ideas and profile will stay here while you sign in.</DialogDescription>
        </DialogHeader>
        <CustomerAuthForm onAuthenticated={() => {
          if (pending.current === activeRequest) finish(true);
        }} />
      </DialogContent>
    </Dialog>,
  };
}
