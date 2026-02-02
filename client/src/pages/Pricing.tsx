import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { 
  Plus, 
  DollarSign, 
  Trash2, 
  Edit, 
  CheckCircle2,
  Clock,
  Archive,
  Package
} from "lucide-react";
import type { PricingVersion, PricingItem, Domain } from "@shared/schema";

const pricingItemFormSchema = z.object({
  pricingVersionId: z.string().min(1, "Please select a version"),
  sku: z.string().min(1, "SKU is required"),
  name: z.string().min(2, "Name must be at least 2 characters"),
  unitCost: z.string().transform((val) => parseFloat(val)),
  margin: z.string().transform((val) => parseFloat(val)),
  unitLabel: z.string().default("unit"),
  isActive: z.boolean().default(true),
});

const pricingVersionFormSchema = z.object({
  domainId: z.string().min(1, "Please select a domain"),
  version: z.string().min(1, "Version is required"),
});

type PricingItemFormValues = z.input<typeof pricingItemFormSchema>;
type PricingVersionFormValues = z.input<typeof pricingVersionFormSchema>;

function PricingItemCard({ item, onEdit, onDelete }: { 
  item: PricingItem; 
  onEdit: () => void; 
  onDelete: () => void;
}) {
  const unitPrice = Number(item.unitCost) * (1 + Number(item.margin) / 100);

  return (
    <div className="flex items-center gap-4 p-4 rounded-lg border">
      <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center shrink-0">
        <Package className="h-5 w-5 text-muted-foreground" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <p className="font-medium truncate">{item.name}</p>
          {item.isActive ? (
            <Badge variant="outline" className="text-xs border-green-500 text-green-600">Active</Badge>
          ) : (
            <Badge variant="secondary" className="text-xs">Inactive</Badge>
          )}
        </div>
        <div className="flex items-center gap-4 text-xs text-muted-foreground">
          <span>SKU: {item.sku}</span>
          <span>{item.unitLabel}</span>
        </div>
      </div>
      <div className="text-right shrink-0">
        <p className="text-sm font-medium">${unitPrice.toFixed(2)}</p>
        <p className="text-xs text-muted-foreground">
          Cost: ${Number(item.unitCost).toFixed(2)} + {Number(item.margin)}%
        </p>
      </div>
      <div className="flex gap-1 shrink-0">
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onEdit}>
          <Edit className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={onDelete}>
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

function PricingVersionCard({ 
  version, 
  domain, 
  items,
  onAddItem,
  onEditItem,
  onDeleteItem,
  onActivate
}: { 
  version: PricingVersion; 
  domain?: Domain;
  items: PricingItem[];
  onAddItem: () => void;
  onEditItem: (item: PricingItem) => void;
  onDeleteItem: (item: PricingItem) => void;
  onActivate: () => void;
}) {
  const versionItems = items.filter(i => i.pricingVersionId === version.id);

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <DollarSign className="h-5 w-5 text-primary" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <CardTitle className="text-base">v{version.version}</CardTitle>
                {version.isActive ? (
                  <Badge variant="default" className="text-xs">
                    <CheckCircle2 className="h-3 w-3 mr-1" />
                    Active
                  </Badge>
                ) : (
                  <Badge variant="secondary" className="text-xs">
                    <Archive className="h-3 w-3 mr-1" />
                    Archived
                  </Badge>
                )}
              </div>
              <CardDescription className="text-xs">
                {domain?.name || "Unknown domain"} - {versionItems.length} items
              </CardDescription>
            </div>
          </div>
          <div className="flex gap-2">
            {!version.isActive && (
              <Button variant="outline" size="sm" onClick={onActivate}>
                Activate
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={onAddItem}>
              <Plus className="h-3 w-3 mr-1" />
              Add Item
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {versionItems.length === 0 ? (
          <div className="text-center py-8">
            <Package className="h-8 w-8 text-muted-foreground/50 mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">No pricing items yet</p>
            <Button variant="link" size="sm" onClick={onAddItem}>
              Add your first item
            </Button>
          </div>
        ) : (
          <div className="space-y-2">
            {versionItems.map((item) => (
              <PricingItemCard 
                key={item.id} 
                item={item}
                onEdit={() => onEditItem(item)}
                onDelete={() => onDeleteItem(item)}
              />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function PricingItemFormDialog({ 
  open, 
  onOpenChange, 
  item,
  versions
}: { 
  open: boolean; 
  onOpenChange: (open: boolean) => void; 
  item?: PricingItem;
  versions: PricingVersion[];
}) {
  const { toast } = useToast();
  const isEditing = !!item;

  const form = useForm<PricingItemFormValues>({
    resolver: zodResolver(pricingItemFormSchema),
    defaultValues: {
      pricingVersionId: item?.pricingVersionId || "",
      sku: item?.sku || "",
      name: item?.name || "",
      unitCost: item?.unitCost?.toString() || "0",
      margin: item?.margin?.toString() || "20",
      unitLabel: item?.unitLabel || "unit",
      isActive: item?.isActive ?? true,
    },
  });

  const mutation = useMutation({
    mutationFn: (data: PricingItemFormValues) => {
      if (isEditing) {
        return apiRequest("PATCH", `/api/pricing-items/${item.id}`, data);
      }
      return apiRequest("POST", "/api/pricing-items", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/pricing-items"] });
      toast({ title: isEditing ? "Item updated" : "Item created" });
      onOpenChange(false);
      form.reset();
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEditing ? "Edit Pricing Item" : "Add Pricing Item"}</DialogTitle>
          <DialogDescription>
            Define the cost, margin, and details for this pricing item.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit((data) => mutation.mutate(data))} className="space-y-4">
            <FormField
              control={form.control}
              name="pricingVersionId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Pricing Version</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select version" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {versions.map((v) => (
                        <SelectItem key={v.id} value={v.id}>v{v.version}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="sku"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>SKU</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g., PERG-001" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g., Standard Pergola" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <FormField
                control={form.control}
                name="unitCost"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Unit Cost ($)</FormLabel>
                    <FormControl>
                      <Input type="number" step="0.01" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="margin"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Margin (%)</FormLabel>
                    <FormControl>
                      <Input type="number" step="0.1" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="unitLabel"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Unit Label</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g., sqm, hour" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="isActive"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between rounded-lg border p-3">
                  <div className="space-y-0.5">
                    <FormLabel className="text-base">Active</FormLabel>
                    <FormDescription>
                      Include this item in pricing calculations
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                </FormItem>
              )}
            />

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? "Saving..." : isEditing ? "Update" : "Create"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

function PricingVersionFormDialog({ 
  open, 
  onOpenChange, 
  domains
}: { 
  open: boolean; 
  onOpenChange: (open: boolean) => void; 
  domains: Domain[];
}) {
  const { toast } = useToast();

  const form = useForm<PricingVersionFormValues>({
    resolver: zodResolver(pricingVersionFormSchema),
    defaultValues: {
      domainId: "",
      version: "1.0",
    },
  });

  const mutation = useMutation({
    mutationFn: (data: PricingVersionFormValues) => apiRequest("POST", "/api/pricing-versions", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/pricing-versions"] });
      toast({ title: "Pricing version created" });
      onOpenChange(false);
      form.reset();
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create Pricing Version</DialogTitle>
          <DialogDescription>
            Create a new pricing version for a domain.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit((data) => mutation.mutate(data))} className="space-y-4">
            <FormField
              control={form.control}
              name="domainId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Domain</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select domain" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {domains.map((domain) => (
                        <SelectItem key={domain.id} value={domain.id}>{domain.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="version"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Version</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g., 1.0" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? "Creating..." : "Create"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

export default function Pricing() {
  const { toast } = useToast();
  const [selectedDomain, setSelectedDomain] = useState<string>("all");
  const [itemDialogOpen, setItemDialogOpen] = useState(false);
  const [versionDialogOpen, setVersionDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PricingItem | undefined>();
  const [selectedVersionId, setSelectedVersionId] = useState<string>("");

  const { data: domains = [], isLoading: domainsLoading } = useQuery<Domain[]>({
    queryKey: ["/api/domains"],
  });

  const { data: versions = [], isLoading: versionsLoading } = useQuery<PricingVersion[]>({
    queryKey: ["/api/pricing-versions"],
  });

  const { data: items = [], isLoading: itemsLoading } = useQuery<PricingItem[]>({
    queryKey: ["/api/pricing-items"],
  });

  const deleteItemMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/pricing-items/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/pricing-items"] });
      toast({ title: "Item deleted" });
    },
  });

  const activateVersionMutation = useMutation({
    mutationFn: (id: string) => apiRequest("POST", `/api/pricing-versions/${id}/activate`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/pricing-versions"] });
      toast({ title: "Version activated" });
    },
  });

  const filteredVersions = versions.filter((v) => {
    if (selectedDomain !== "all" && v.domainId !== selectedDomain) return false;
    return true;
  });

  const getDomain = (domainId: string) => domains.find(d => d.id === domainId);

  const handleAddItem = (versionId: string) => {
    setEditingItem(undefined);
    setSelectedVersionId(versionId);
    setItemDialogOpen(true);
  };

  const handleEditItem = (item: PricingItem) => {
    setEditingItem(item);
    setSelectedVersionId(item.pricingVersionId);
    setItemDialogOpen(true);
  };

  const isLoading = domainsLoading || versionsLoading || itemsLoading;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Pricing</h1>
          <p className="text-muted-foreground">
            Manage pricing versions and items for deterministic quote calculations
          </p>
        </div>
        <Button onClick={() => setVersionDialogOpen(true)} data-testid="button-create-version">
          <Plus className="h-4 w-4 mr-2" />
          New Version
        </Button>
      </div>

      <div className="flex flex-wrap gap-4">
        <Select value={selectedDomain} onValueChange={setSelectedDomain}>
          <SelectTrigger className="w-48" data-testid="select-filter-domain">
            <SelectValue placeholder="Filter by domain" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Domains</SelectItem>
            {domains.map((domain) => (
              <SelectItem key={domain.id} value={domain.id}>{domain.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <Card key={i}>
              <CardHeader>
                <Skeleton className="h-10 w-10 rounded-lg" />
                <Skeleton className="h-5 w-32 mt-2" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-20 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : filteredVersions.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <DollarSign className="h-12 w-12 text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-medium mb-2">No pricing versions yet</h3>
            <p className="text-sm text-muted-foreground text-center mb-4">
              Create a pricing version to start adding items.
            </p>
            <Button onClick={() => setVersionDialogOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Create Version
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredVersions.map((version) => (
            <PricingVersionCard 
              key={version.id}
              version={version}
              domain={getDomain(version.domainId)}
              items={items}
              onAddItem={() => handleAddItem(version.id)}
              onEditItem={handleEditItem}
              onDeleteItem={(item) => deleteItemMutation.mutate(item.id)}
              onActivate={() => activateVersionMutation.mutate(version.id)}
            />
          ))}
        </div>
      )}

      <PricingItemFormDialog 
        open={itemDialogOpen} 
        onOpenChange={setItemDialogOpen}
        item={editingItem}
        versions={versions}
      />

      <PricingVersionFormDialog 
        open={versionDialogOpen} 
        onOpenChange={setVersionDialogOpen}
        domains={domains}
      />
    </div>
  );
}
