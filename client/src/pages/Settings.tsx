import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { 
  Settings as SettingsIcon, 
  Building, 
  Mail, 
  Shield, 
  Bell,
  Database,
  Key,
  Save,
  Loader2,
  CheckCircle2,
  Send
} from "lucide-react";
import type { Domain } from "@shared/schema";

export default function Settings() {
  const { toast } = useToast();
  const { domain, refetch } = useAuth();
  
  const [companyName, setCompanyName] = useState("");
  const [notificationEmail, setNotificationEmail] = useState("");
  const [primaryColor, setPrimaryColor] = useState("#3b82f6");
  const [offerValidity, setOfferValidity] = useState("30");
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [autoApprove, setAutoApprove] = useState(false);
  
  const [smtpHost, setSmtpHost] = useState("");
  const [smtpPort, setSmtpPort] = useState("587");
  const [smtpUser, setSmtpUser] = useState("");
  const [smtpPassword, setSmtpPassword] = useState("");
  const [smtpSecure, setSmtpSecure] = useState(false);
  const [testEmailSending, setTestEmailSending] = useState(false);

  const { data: domainData, isLoading } = useQuery<Domain>({
    queryKey: ["/api/domains", domain?.id],
    enabled: !!domain?.id,
  });

  useEffect(() => {
    if (domainData) {
      setCompanyName(domainData.companyName || "");
      setNotificationEmail(domainData.notificationEmail || "");
      setPrimaryColor(domainData.primaryColor || "#3b82f6");
      setSmtpHost(domainData.smtpHost || "");
      setSmtpPort(String(domainData.smtpPort || 587));
      setSmtpUser(domainData.smtpUser || "");
      setSmtpPassword(domainData.smtpPassword || "");
      setSmtpSecure(domainData.smtpSecure || false);
    }
  }, [domainData]);

  const saveDomainMutation = useMutation({
    mutationFn: (data: Partial<Domain>) => 
      apiRequest("PATCH", `/api/domains/${domain?.id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/domains"] });
      refetch();
      toast({ 
        title: "Setările au fost salvate", 
        description: "Modificările au fost aplicate cu succes." 
      });
    },
    onError: () => {
      toast({ 
        title: "Eroare la salvare", 
        description: "A apărut o eroare. Vă rugăm încercați din nou.",
        variant: "destructive"
      });
    },
  });

  const handleSaveCompany = () => {
    saveDomainMutation.mutate({
      companyName,
      notificationEmail,
      primaryColor,
    });
  };

  const handleSaveSMTP = () => {
    saveDomainMutation.mutate({
      smtpHost,
      smtpPort: parseInt(smtpPort),
      smtpUser,
      smtpPassword,
      smtpSecure,
    });
  };

  const handleTestEmail = async () => {
    setTestEmailSending(true);
    try {
      await apiRequest("POST", `/api/domains/${domain?.id}/test-email`);
      toast({ 
        title: "Email de test trimis", 
        description: `Un email de test a fost trimis la ${notificationEmail}` 
      });
    } catch {
      toast({ 
        title: "Eroare la trimitere", 
        description: "Verificați configurația SMTP și încercați din nou.",
        variant: "destructive"
      });
    } finally {
      setTestEmailSending(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight" data-testid="page-title">Setări</h1>
        <p className="text-muted-foreground">
          Configurați contul și preferințele pentru {domain?.companyName || domain?.name}
        </p>
      </div>

      <Tabs defaultValue="company" className="space-y-6">
        <TabsList>
          <TabsTrigger value="company" data-testid="tab-company">
            <Building className="h-4 w-4 mr-2" />
            Companie
          </TabsTrigger>
          <TabsTrigger value="smtp" data-testid="tab-smtp">
            <Mail className="h-4 w-4 mr-2" />
            Email SMTP
          </TabsTrigger>
          <TabsTrigger value="notifications" data-testid="tab-notifications">
            <Bell className="h-4 w-4 mr-2" />
            Notificări
          </TabsTrigger>
          <TabsTrigger value="offers" data-testid="tab-offers">
            <SettingsIcon className="h-4 w-4 mr-2" />
            Oferte
          </TabsTrigger>
        </TabsList>

        <TabsContent value="company" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Informații Companie</CardTitle>
              <CardDescription>
                Aceste informații apar pe oferte și comunicări
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="company-name">Numele Companiei</Label>
                  <Input 
                    id="company-name"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="SC Firma SRL"
                    data-testid="input-company-name"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="notification-email">Email Notificări</Label>
                  <Input 
                    id="notification-email"
                    type="email"
                    value={notificationEmail}
                    onChange={(e) => setNotificationEmail(e.target.value)}
                    placeholder="notificari@firma.ro"
                    data-testid="input-notification-email"
                  />
                  <p className="text-xs text-muted-foreground">
                    La această adresă veți primi notificări despre cereri noi
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Branding</CardTitle>
              <CardDescription>
                Personalizați aspectul ofertelor dumneavoastră
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Logo Companie</Label>
                  <div className="flex items-center gap-4">
                    <div className="h-20 w-20 rounded-lg border-2 border-dashed flex items-center justify-center text-muted-foreground">
                      <Building className="h-8 w-8" />
                    </div>
                    <Button variant="outline">Încarcă Logo</Button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Recomandat: 200x200px, PNG sau SVG
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="primary-color">Culoare Principală</Label>
                  <div className="flex items-center gap-2">
                    <Input 
                      id="primary-color"
                      type="color"
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      className="w-16 h-10 p-1"
                      data-testid="input-primary-color"
                    />
                    <Input 
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      className="flex-1 font-mono"
                      data-testid="input-primary-color-hex"
                    />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end">
            <Button 
              onClick={handleSaveCompany} 
              disabled={saveDomainMutation.isPending}
              data-testid="button-save-company"
            >
              {saveDomainMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Save className="h-4 w-4 mr-2" />
              )}
              Salvează Setările
            </Button>
          </div>
        </TabsContent>

        <TabsContent value="smtp" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Configurare Server SMTP</CardTitle>
              <CardDescription>
                Configurați serverul de email pentru trimiterea notificărilor și ofertelor
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="smtp-host">Server SMTP</Label>
                  <Input 
                    id="smtp-host"
                    value={smtpHost}
                    onChange={(e) => setSmtpHost(e.target.value)}
                    placeholder="smtp.gmail.com"
                    data-testid="input-smtp-host"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="smtp-port">Port</Label>
                  <Input 
                    id="smtp-port"
                    type="number"
                    value={smtpPort}
                    onChange={(e) => setSmtpPort(e.target.value)}
                    placeholder="587"
                    data-testid="input-smtp-port"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="smtp-user">Utilizator SMTP</Label>
                  <Input 
                    id="smtp-user"
                    value={smtpUser}
                    onChange={(e) => setSmtpUser(e.target.value)}
                    placeholder="email@firma.ro"
                    data-testid="input-smtp-user"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="smtp-password">Parolă SMTP</Label>
                  <Input 
                    id="smtp-password"
                    type="password"
                    value={smtpPassword}
                    onChange={(e) => setSmtpPassword(e.target.value)}
                    placeholder="••••••••"
                    data-testid="input-smtp-password"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <div className="space-y-0.5">
                  <Label>Conexiune Securizată (SSL/TLS)</Label>
                  <p className="text-xs text-muted-foreground">
                    Activați pentru portul 465, dezactivați pentru 587 cu STARTTLS
                  </p>
                </div>
                <Switch 
                  checked={smtpSecure} 
                  onCheckedChange={setSmtpSecure}
                  data-testid="switch-smtp-secure"
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Testare Configurație</CardTitle>
              <CardDescription>
                Trimiteți un email de test pentru a verifica configurația SMTP
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-4">
                <Button 
                  variant="outline"
                  onClick={handleTestEmail}
                  disabled={testEmailSending || !smtpHost || !smtpUser}
                  data-testid="button-test-email"
                >
                  {testEmailSending ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4 mr-2" />
                  )}
                  Trimite Email de Test
                </Button>
                {smtpHost && smtpUser && (
                  <div className="flex items-center gap-2 text-sm text-green-600">
                    <CheckCircle2 className="h-4 w-4" />
                    SMTP configurat
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end">
            <Button 
              onClick={handleSaveSMTP} 
              disabled={saveDomainMutation.isPending}
              data-testid="button-save-smtp"
            >
              {saveDomainMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Save className="h-4 w-4 mr-2" />
              )}
              Salvează Configurația SMTP
            </Button>
          </div>
        </TabsContent>

        <TabsContent value="notifications" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Notificări Email</CardTitle>
              <CardDescription>
                Configurați când să primiți alerte prin email
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Cereri Noi de Ofertă</Label>
                  <p className="text-xs text-muted-foreground">
                    Notificare când sosește o cerere nouă
                  </p>
                </div>
                <Switch 
                  checked={emailNotifications} 
                  onCheckedChange={setEmailNotifications}
                  data-testid="switch-notify-new-quotes"
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Oferte În Așteptare</Label>
                  <p className="text-xs text-muted-foreground">
                    Notificare când o ofertă necesită revizuire
                  </p>
                </div>
                <Switch defaultChecked data-testid="switch-notify-pending" />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Rezumat Zilnic</Label>
                  <p className="text-xs text-muted-foreground">
                    Primiți un sumar zilnic al activității
                  </p>
                </div>
                <Switch data-testid="switch-notify-daily" />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="offers" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Setări Implicite Oferte</CardTitle>
              <CardDescription>
                Configurări pentru ofertele generate
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="offer-validity">Valabilitate Ofertă (zile)</Label>
                <Input 
                  id="offer-validity"
                  type="number"
                  value={offerValidity}
                  onChange={(e) => setOfferValidity(e.target.value)}
                  className="w-32"
                  data-testid="input-offer-validity"
                />
                <p className="text-xs text-muted-foreground">
                  Cât timp rămân valabile ofertele după trimitere
                </p>
              </div>

              <Separator />

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Aprobare Automată</Label>
                  <p className="text-xs text-muted-foreground">
                    Sari peste aprobarea manuală a ofertelor
                  </p>
                </div>
                <Switch 
                  checked={autoApprove} 
                  onCheckedChange={setAutoApprove}
                  data-testid="switch-auto-approve"
                />
              </div>

              {autoApprove && (
                <div className="rounded-lg border border-yellow-200 bg-yellow-50 dark:border-yellow-900 dark:bg-yellow-900/20 p-3">
                  <p className="text-sm text-yellow-800 dark:text-yellow-200">
                    Atenție: Activarea aprobării automate înseamnă că ofertele vor fi trimise clienților fără revizuire umană.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Calcul Prețuri</CardTitle>
              <CardDescription>
                Cum se calculează prețurile pentru oferte
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Include TVA în Total</Label>
                  <p className="text-xs text-muted-foreground">
                    Afișează prețurile cu TVA inclus
                  </p>
                </div>
                <Switch defaultChecked data-testid="switch-include-tax" />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Rotunjire la Euro</Label>
                  <p className="text-xs text-muted-foreground">
                    Rotunjește sumele finale la numere întregi
                  </p>
                </div>
                <Switch data-testid="switch-round-amounts" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Securitate</CardTitle>
              <CardDescription>
                Setări de securitate și control acces
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-4 p-4 rounded-lg border bg-green-50 dark:bg-green-900/20">
                <Database className="h-8 w-8 text-green-600" />
                <div className="flex-1">
                  <p className="font-medium">PostgreSQL</p>
                  <p className="text-sm text-muted-foreground">Conectat prin Replit</p>
                </div>
                <Button variant="ghost" size="sm" disabled>Conectat</Button>
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Jurnal Audit</Label>
                  <p className="text-xs text-muted-foreground">
                    Urmărește toate modificările prompturilor, prețurilor și aprobărilor
                  </p>
                </div>
                <Switch defaultChecked disabled />
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
