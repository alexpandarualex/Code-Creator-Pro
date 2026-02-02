import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Plus, FileText, Trash2, Edit, Star, Copy } from "lucide-react";
import type { Template, Domain } from "@shared/schema";

const templateFormSchema = z.object({
  domainId: z.string().min(1, "Please select a domain"),
  name: z.string().min(2, "Name must be at least 2 characters"),
  html: z.string().min(10, "Template HTML is required"),
  isDefault: z.boolean().default(false),
});

type TemplateFormValues = z.infer<typeof templateFormSchema>;

const defaultTemplateHtml = `<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; margin: 40px; }
    .header { border-bottom: 2px solid #333; padding-bottom: 20px; margin-bottom: 20px; }
    .company-name { font-size: 24px; font-weight: bold; }
    .offer-title { font-size: 18px; color: #666; }
    .client-info { margin: 20px 0; }
    .line-items { width: 100%; border-collapse: collapse; margin: 20px 0; }
    .line-items th, .line-items td { border: 1px solid #ddd; padding: 10px; text-align: left; }
    .line-items th { background: #f5f5f5; }
    .total-row { font-weight: bold; background: #f0f0f0; }
    .footer { margin-top: 40px; font-size: 12px; color: #666; }
  </style>
</head>
<body>
  <div class="header">
    <div class="company-name">{{company_name}}</div>
    <div class="offer-title">Offer #{{offer_id}}</div>
  </div>
  
  <div class="client-info">
    <p><strong>Client:</strong> {{client_name}}</p>
    <p><strong>Email:</strong> {{client_email}}</p>
    <p><strong>Date:</strong> {{date}}</p>
    <p><strong>Valid Until:</strong> {{valid_until}}</p>
  </div>
  
  <h3>Project Description</h3>
  <p>{{project_description}}</p>
  
  <h3>Line Items</h3>
  <table class="line-items">
    <thead>
      <tr>
        <th>Item</th>
        <th>Quantity</th>
        <th>Unit Price</th>
        <th>Total</th>
      </tr>
    </thead>
    <tbody>
      {{#each line_items}}
      <tr>
        <td>{{name}}</td>
        <td>{{quantity}}</td>
        <td>{{unit_price}}</td>
        <td>{{total}}</td>
      </tr>
      {{/each}}
    </tbody>
    <tfoot>
      <tr class="total-row">
        <td colspan="3">Total</td>
        <td>{{total_amount}}</td>
      </tr>
    </tfoot>
  </table>
  
  <h3>Terms & Conditions</h3>
  <p>{{terms_conditions}}</p>
  
  <div class="footer">
    <p>Thank you for your business!</p>
    <p>{{company_name}} | {{company_email}} | {{company_phone}}</p>
  </div>
</body>
</html>`;

function TemplateCard({ template, domain, onEdit, onDelete }: { 
  template: Template; 
  domain?: Domain;
  onEdit: () => void; 
  onDelete: () => void;
}) {
  const { toast } = useToast();

  const copyHtml = () => {
    navigator.clipboard.writeText(template.html);
    toast({ title: "Template HTML copied to clipboard" });
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center">
              <FileText className="h-5 w-5 text-muted-foreground" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <CardTitle className="text-base">{template.name}</CardTitle>
                {template.isDefault && (
                  <Star className="h-4 w-4 text-yellow-500 fill-yellow-500" />
                )}
              </div>
              <CardDescription className="text-xs">
                {domain?.name || "Unknown domain"}
              </CardDescription>
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span>
            {(template.placeholdersJson as string[])?.length || 0} placeholders
          </span>
          <span>Created {new Date(template.createdAt).toLocaleDateString()}</span>
        </div>

        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={onEdit} data-testid={`button-edit-template-${template.id}`}>
            <Edit className="h-3 w-3 mr-1" />
            Edit
          </Button>
          <Button variant="ghost" size="sm" onClick={copyHtml} data-testid={`button-copy-template-${template.id}`}>
            <Copy className="h-3 w-3 mr-1" />
            Copy
          </Button>
          <Button 
            variant="ghost" 
            size="sm" 
            className="text-destructive hover:text-destructive"
            onClick={onDelete}
            data-testid={`button-delete-template-${template.id}`}
          >
            <Trash2 className="h-3 w-3" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function TemplateFormDialog({ 
  open, 
  onOpenChange, 
  template,
  domains
}: { 
  open: boolean; 
  onOpenChange: (open: boolean) => void; 
  template?: Template;
  domains: Domain[];
}) {
  const { toast } = useToast();
  const isEditing = !!template;

  const form = useForm<TemplateFormValues>({
    resolver: zodResolver(templateFormSchema),
    defaultValues: {
      domainId: template?.domainId || "",
      name: template?.name || "",
      html: template?.html || defaultTemplateHtml,
      isDefault: template?.isDefault || false,
    },
  });

  const mutation = useMutation({
    mutationFn: (data: TemplateFormValues) => {
      if (isEditing) {
        return apiRequest("PATCH", `/api/templates/${template.id}`, data);
      }
      return apiRequest("POST", "/api/templates", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/templates"] });
      toast({ title: isEditing ? "Template updated" : "Template created" });
      onOpenChange(false);
      form.reset();
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Edit Template" : "Create New Template"}</DialogTitle>
          <DialogDescription>
            Define HTML templates for offer documents. Use placeholders like {"{{client_name}}"}.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit((data) => mutation.mutate(data))} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="domainId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Domain</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-template-domain">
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
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Template Name</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g., Standard Offer" {...field} data-testid="input-template-name" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="html"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>HTML Template</FormLabel>
                  <FormDescription>
                    Use placeholders: {"{{client_name}}"}, {"{{total_amount}}"}, {"{{line_items}}"}, etc.
                  </FormDescription>
                  <FormControl>
                    <Textarea 
                      className="min-h-[300px] font-mono text-sm"
                      {...field} 
                      data-testid="textarea-template-html"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="isDefault"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between rounded-lg border p-3">
                  <div className="space-y-0.5">
                    <FormLabel className="text-base">Default Template</FormLabel>
                    <FormDescription>
                      Use this template by default for new offers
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
              <Button type="submit" disabled={mutation.isPending} data-testid="button-save-template">
                {mutation.isPending ? "Saving..." : isEditing ? "Update" : "Create"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

export default function Templates() {
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<Template | undefined>();

  const { data: templates = [], isLoading } = useQuery<Template[]>({
    queryKey: ["/api/templates"],
  });

  const { data: domains = [] } = useQuery<Domain[]>({
    queryKey: ["/api/domains"],
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/templates/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/templates"] });
      toast({ title: "Template deleted" });
    },
  });

  const handleEdit = (template: Template) => {
    setEditingTemplate(template);
    setDialogOpen(true);
  };

  const handleCreate = () => {
    setEditingTemplate(undefined);
    setDialogOpen(true);
  };

  const getDomain = (domainId: string) => domains.find(d => d.id === domainId);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Templates</h1>
          <p className="text-muted-foreground">
            HTML templates for offer documents
          </p>
        </div>
        <Button onClick={handleCreate} data-testid="button-create-template">
          <Plus className="h-4 w-4 mr-2" />
          Add Template
        </Button>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardHeader>
                <Skeleton className="h-10 w-10 rounded-lg" />
                <Skeleton className="h-5 w-32 mt-2" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-4 w-24" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : templates.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <FileText className="h-12 w-12 text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-medium mb-2">No templates yet</h3>
            <p className="text-sm text-muted-foreground text-center mb-4">
              Create HTML templates for your offer documents.
            </p>
            <Button onClick={handleCreate}>
              <Plus className="h-4 w-4 mr-2" />
              Create Template
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {templates.map((template) => (
            <TemplateCard 
              key={template.id} 
              template={template}
              domain={getDomain(template.domainId)}
              onEdit={() => handleEdit(template)}
              onDelete={() => deleteMutation.mutate(template.id)}
            />
          ))}
        </div>
      )}

      <TemplateFormDialog 
        open={dialogOpen} 
        onOpenChange={setDialogOpen} 
        template={editingTemplate}
        domains={domains}
      />
    </div>
  );
}
