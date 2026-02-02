import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth";
import { useLocation } from "wouter";
import {
  Globe,
  Users,
  FileText,
  DollarSign,
  Building2,
  Plus,
  ExternalLink,
  LogOut,
  Shield,
} from "lucide-react";
import { useState } from "react";

interface Domain {
  id: string;
  name: string;
  slug: string;
  companyName: string | null;
  isActive: boolean;
  createdAt: string;
}

interface User {
  id: string;
  email: string;
  name: string | null;
  role: string;
  domainId: string | null;
  isActive: boolean;
}

interface Stats {
  totalDomains: number;
  totalUsers: number;
  totalQuotes: number;
  totalOffers: number;
  totalRevenue: number;
}

function AddDomainDialog() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [description, setDescription] = useState("");
  const { toast } = useToast();

  const mutation = useMutation({
    mutationFn: async (data: { name: string; slug: string; companyName: string; description: string }) => {
      return apiRequest("POST", "/api/admin/domains", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/domains"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/stats"] });
      setOpen(false);
      setName("");
      setSlug("");
      setCompanyName("");
      setDescription("");
      toast({ title: "Succes", description: "Domeniul a fost adăugat cu succes" });
    },
    onError: () => {
      toast({ title: "Eroare", description: "Nu s-a putut adăuga domeniul", variant: "destructive" });
    },
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button data-testid="button-add-domain">
          <Plus className="h-4 w-4 mr-2" />
          Adaugă Domeniu
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Adaugă Domeniu Nou</DialogTitle>
          <DialogDescription>
            Creează un nou domeniu/firmă pe platformă
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="name">Nume Domeniu</Label>
            <Input
              id="name"
              placeholder="ex: Pergole & Terase"
              value={name}
              onChange={(e) => setName(e.target.value)}
              data-testid="input-domain-name"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="slug">Slug (URL)</Label>
            <Input
              id="slug"
              placeholder="ex: tende.ro"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              data-testid="input-domain-slug"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="companyName">Nume Companie</Label>
            <Input
              id="companyName"
              placeholder="ex: PergolaTrade SRL"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              data-testid="input-company-name"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="description">Descriere</Label>
            <Textarea
              id="description"
              placeholder="Descriere scurtă a activității..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              data-testid="input-domain-description"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Anulează</Button>
          <Button 
            onClick={() => mutation.mutate({ name, slug, companyName, description })}
            disabled={mutation.isPending || !name || !slug}
            data-testid="button-save-domain"
          >
            {mutation.isPending ? "Se salvează..." : "Salvează"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const [, navigate] = useLocation();

  const { data: stats, isLoading: statsLoading } = useQuery<Stats>({
    queryKey: ["/api/admin/stats"],
  });

  const { data: domains = [], isLoading: domainsLoading } = useQuery<Domain[]>({
    queryKey: ["/api/admin/domains"],
  });

  const { data: users = [], isLoading: usersLoading } = useQuery<User[]>({
    queryKey: ["/api/admin/users"],
  });

  const handleLogout = async () => {
    await logout();
    navigate("/admin/login");
  };

  const handleOpenDomain = (slug: string) => {
    window.open(`/${slug}`, "_blank");
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Shield className="h-8 w-8 text-primary" />
            <div>
              <h1 className="text-xl font-bold">Panou Super-Admin</h1>
              <p className="text-sm text-muted-foreground">
                Gestionare platformă CRM
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-muted-foreground" data-testid="text-admin-email">
              {user?.email}
            </span>
            <Button variant="outline" onClick={handleLogout} data-testid="button-admin-logout">
              <LogOut className="h-4 w-4 mr-2" />
              Deconectare
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 space-y-8">
        <div className="grid gap-4 md:grid-cols-5">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-blue-100 dark:bg-blue-900/20 flex items-center justify-center">
                  <Globe className="h-5 w-5 text-blue-600" />
                </div>
                <div>
                  {statsLoading ? (
                    <Skeleton className="h-8 w-12" />
                  ) : (
                    <p className="text-2xl font-bold" data-testid="stat-domains">{stats?.totalDomains || 0}</p>
                  )}
                  <p className="text-xs text-muted-foreground">Domenii</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-green-100 dark:bg-green-900/20 flex items-center justify-center">
                  <Users className="h-5 w-5 text-green-600" />
                </div>
                <div>
                  {statsLoading ? (
                    <Skeleton className="h-8 w-12" />
                  ) : (
                    <p className="text-2xl font-bold" data-testid="stat-users">{stats?.totalUsers || 0}</p>
                  )}
                  <p className="text-xs text-muted-foreground">Utilizatori</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-yellow-100 dark:bg-yellow-900/20 flex items-center justify-center">
                  <FileText className="h-5 w-5 text-yellow-600" />
                </div>
                <div>
                  {statsLoading ? (
                    <Skeleton className="h-8 w-12" />
                  ) : (
                    <p className="text-2xl font-bold" data-testid="stat-quotes">{stats?.totalQuotes || 0}</p>
                  )}
                  <p className="text-xs text-muted-foreground">Cereri</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-purple-100 dark:bg-purple-900/20 flex items-center justify-center">
                  <FileText className="h-5 w-5 text-purple-600" />
                </div>
                <div>
                  {statsLoading ? (
                    <Skeleton className="h-8 w-12" />
                  ) : (
                    <p className="text-2xl font-bold" data-testid="stat-offers">{stats?.totalOffers || 0}</p>
                  )}
                  <p className="text-xs text-muted-foreground">Oferte</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <DollarSign className="h-5 w-5 text-primary" />
                </div>
                <div>
                  {statsLoading ? (
                    <Skeleton className="h-8 w-12" />
                  ) : (
                    <p className="text-2xl font-bold" data-testid="stat-revenue">€{(stats?.totalRevenue || 0).toLocaleString("ro-RO")}</p>
                  )}
                  <p className="text-xs text-muted-foreground">Venituri</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle>Domenii / Firme</CardTitle>
                <CardDescription>Toate domeniile înregistrate pe platformă</CardDescription>
              </div>
              <AddDomainDialog />
            </CardHeader>
            <CardContent>
              {domainsLoading ? (
                <div className="space-y-2">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Domeniu</TableHead>
                      <TableHead>Companie</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Acțiuni</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {domains.map((domain) => (
                      <TableRow key={domain.id} data-testid={`row-domain-${domain.id}`}>
                        <TableCell className="font-medium">{domain.slug}</TableCell>
                        <TableCell>{domain.companyName || domain.name}</TableCell>
                        <TableCell>
                          <Badge variant={domain.isActive ? "default" : "secondary"}>
                            {domain.isActive ? "Activ" : "Inactiv"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button 
                            variant="ghost" 
                            size="sm"
                            onClick={() => handleOpenDomain(domain.slug.replace(".ro", ""))}
                            data-testid={`button-open-domain-${domain.id}`}
                          >
                            <ExternalLink className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Utilizatori</CardTitle>
              <CardDescription>Toți utilizatorii înregistrați pe platformă</CardDescription>
            </CardHeader>
            <CardContent>
              {usersLoading ? (
                <div className="space-y-2">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Email</TableHead>
                      <TableHead>Nume</TableHead>
                      <TableHead>Rol</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {users.map((u) => (
                      <TableRow key={u.id} data-testid={`row-user-${u.id}`}>
                        <TableCell className="font-medium">{u.email}</TableCell>
                        <TableCell>{u.name || "-"}</TableCell>
                        <TableCell>
                          <Badge variant={u.role === "super_admin" ? "default" : "outline"}>
                            {u.role === "super_admin" ? "Super Admin" : u.role === "admin" ? "Admin" : u.role}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={u.isActive ? "default" : "secondary"}>
                            {u.isActive ? "Activ" : "Inactiv"}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Link-uri Acces Rapid</CardTitle>
            <CardDescription>Accesați panourile de administrare ale fiecărui domeniu</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {domains.map((domain) => {
                const slugPath = domain.slug.replace(".ro", "");
                return (
                  <Card key={domain.id} className="hover-elevate cursor-pointer" onClick={() => navigate(`/${slugPath}`)}>
                    <CardContent className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                          <Building2 className="h-5 w-5 text-primary" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium truncate">{domain.companyName || domain.name}</p>
                          <p className="text-sm text-muted-foreground">/{slugPath}</p>
                        </div>
                        <ExternalLink className="h-4 w-4 text-muted-foreground" />
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
