import { useState, useEffect } from "react";
import { useLocation, useParams } from "wouter";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, Mail, Lock, Building2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";

interface DomainInfo {
  id: string;
  name: string;
  slug: string;
  companyName: string | null;
  primaryColor: string | null;
}

export default function DomainLoginPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { login, isAuthenticated, user } = useAuth();
  const [, navigate] = useLocation();

  const { data: domainInfo, isLoading: domainLoading } = useQuery<DomainInfo>({
    queryKey: ["/api/public/domain", slug],
    queryFn: async () => {
      const res = await fetch(`/api/public/domain/${slug}`);
      if (!res.ok) throw new Error("Domain not found");
      return res.json();
    },
    enabled: !!slug,
  });

  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(`/${slug}`);
    }
  }, [isAuthenticated, user, slug, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    const result = await login(email, password);

    if (result.success) {
      navigate(`/${slug}`);
    } else {
      setError(result.error || "Eroare la autentificare");
    }

    setIsLoading(false);
  };

  if (domainLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-muted">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!domainInfo) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-muted p-4">
        <Card className="w-full max-w-md">
          <CardContent className="p-8 text-center">
            <Building2 className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <h2 className="text-xl font-bold mb-2">Domeniu negăsit</h2>
            <p className="text-muted-foreground">
              Nu există niciun domeniu cu acest identificator.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-muted p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center space-y-2">
          <div className="flex justify-center mb-4">
            <div 
              className="h-16 w-16 rounded-full flex items-center justify-center"
              style={{ backgroundColor: `${domainInfo.primaryColor || "#3b82f6"}20` }}
            >
              <Building2 
                className="h-8 w-8" 
                style={{ color: domainInfo.primaryColor || "#3b82f6" }}
              />
            </div>
          </div>
          <CardTitle className="text-2xl font-bold">
            {domainInfo.companyName || domainInfo.name}
          </CardTitle>
          <CardDescription>
            Autentificare panou de administrare
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <Alert variant="destructive" data-testid="alert-error">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-2">
              <Label htmlFor="email">Adresa de email</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  placeholder={`admin@${domainInfo.slug}`}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-10"
                  required
                  disabled={isLoading}
                  data-testid="input-email"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Parola</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-10"
                  required
                  disabled={isLoading}
                  data-testid="input-password"
                />
              </div>
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={isLoading}
              style={{ backgroundColor: domainInfo.primaryColor || undefined }}
              data-testid="button-login"
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Se autentifică...
                </>
              ) : (
                "Autentificare"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
