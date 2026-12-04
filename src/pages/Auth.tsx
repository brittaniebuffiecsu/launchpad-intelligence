import { useLocation, useNavigate } from "react-router-dom";
import CustomerAuthForm from "@/components/CustomerAuthForm";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const Auth = () => {
  const navigate = useNavigate();
  const location = useLocation();
  // Restrict return destinations to known local routes.
  const destination = location.state?.returnTo === "/admin" ? "/admin" : "/";

  return <main className="min-h-screen bg-background flex items-center justify-center p-4">
    <div className="w-full max-w-md space-y-6">
      <Button variant="ghost" onClick={() => navigate("/")}>Back to home</Button>
      <Card className="glass-card border-border/50">
        <CardHeader>
          <CardTitle>Welcome to your business workspace</CardTitle>
          <CardDescription>Sign in or create an account to explore ideas and prepare your business plan.</CardDescription>
        </CardHeader>
        <CardContent><CustomerAuthForm onAuthenticated={() => navigate(destination, { replace: true })} /></CardContent>
      </Card>
    </div>
  </main>;
};

export default Auth;
