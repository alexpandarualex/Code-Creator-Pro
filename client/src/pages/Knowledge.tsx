import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { ObjectUploader } from "@/components/ObjectUploader";
import { 
  FileText, 
  Upload, 
  Trash2, 
  BookOpen,
  FileSpreadsheet,
  FileQuestion,
  Cog,
  Download,
  CheckCircle2
} from "lucide-react";
import type { KnowledgeDocument, Domain } from "@shared/schema";

const documentTypeIcons: Record<string, React.ElementType> = {
  pricing: FileSpreadsheet,
  rules: FileText,
  faq: FileQuestion,
  internal_process: Cog,
};

const documentTypeLabels: Record<string, string> = {
  pricing: "Pricing",
  rules: "Rules",
  faq: "FAQ",
  internal_process: "Internal Process",
};

function DocumentCard({ doc, onDelete }: { doc: KnowledgeDocument; onDelete: () => void }) {
  const Icon = documentTypeIcons[doc.type] || FileText;

  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center shrink-0">
            <Icon className="h-5 w-5 text-muted-foreground" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <p className="font-medium text-sm truncate">{doc.filename}</p>
              {doc.isActive && (
                <CheckCircle2 className="h-3 w-3 text-green-600 shrink-0" />
              )}
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Badge variant="outline" className="text-xs">
                {documentTypeLabels[doc.type]}
              </Badge>
              <span>v{doc.version}</span>
              <span>{new Date(doc.createdAt).toLocaleDateString()}</span>
            </div>
            {doc.textExtracted && (
              <p className="text-xs text-muted-foreground mt-2 line-clamp-2">
                {doc.textExtracted.substring(0, 150)}...
              </p>
            )}
          </div>
          <div className="flex gap-1 shrink-0">
            <Button variant="ghost" size="icon" className="h-8 w-8" data-testid={`button-download-doc-${doc.id}`}>
              <Download className="h-4 w-4" />
            </Button>
            <Button 
              variant="ghost" 
              size="icon" 
              className="h-8 w-8 text-destructive hover:text-destructive"
              onClick={onDelete}
              data-testid={`button-delete-doc-${doc.id}`}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function Knowledge() {
  const { toast } = useToast();
  const [selectedDomain, setSelectedDomain] = useState<string>("all");
  const [selectedType, setSelectedType] = useState<string>("all");
  const [uploadDomain, setUploadDomain] = useState<string>("");
  const [uploadType, setUploadType] = useState<string>("rules");

  const { data: domains = [], isLoading: domainsLoading } = useQuery<Domain[]>({
    queryKey: ["/api/domains"],
  });

  const { data: documents = [], isLoading: docsLoading } = useQuery<KnowledgeDocument[]>({
    queryKey: ["/api/knowledge"],
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/knowledge/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/knowledge"] });
      toast({ title: "Document deleted successfully" });
    },
  });

  const uploadMutation = useMutation({
    mutationFn: (data: { domainId: string; type: string; filename: string; storageUrl: string }) => 
      apiRequest("POST", "/api/knowledge", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/knowledge"] });
      toast({ title: "Document uploaded successfully" });
    },
  });

  const filteredDocuments = documents.filter((doc) => {
    if (selectedDomain !== "all" && doc.domainId !== selectedDomain) return false;
    if (selectedType !== "all" && doc.type !== selectedType) return false;
    return true;
  });

  const handleUploadComplete = async (result: { successful?: Array<{ uploadURL?: string }> }) => {
    if (!uploadDomain) {
      toast({ title: "Please select a domain first", variant: "destructive" });
      return;
    }

    const successfulUploads = result.successful || [];
    for (const upload of successfulUploads) {
      if (upload.uploadURL) {
        const filename = `document_${Date.now()}.pdf`;
        await uploadMutation.mutateAsync({
          domainId: uploadDomain,
          type: uploadType,
          filename,
          storageUrl: upload.uploadURL.split("?")[0],
        });
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Knowledge Base</h1>
          <p className="text-muted-foreground">
            Upload documents to power AI extraction and responses
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Upload New Document</CardTitle>
          <CardDescription>
            Add pricing documents, rules, FAQs, or internal processes
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4">
            <Select value={uploadDomain} onValueChange={setUploadDomain}>
              <SelectTrigger className="w-48" data-testid="select-upload-domain">
                <SelectValue placeholder="Select domain" />
              </SelectTrigger>
              <SelectContent>
                {domains.map((domain) => (
                  <SelectItem key={domain.id} value={domain.id}>{domain.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={uploadType} onValueChange={setUploadType}>
              <SelectTrigger className="w-48" data-testid="select-upload-type">
                <SelectValue placeholder="Document type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pricing">Pricing</SelectItem>
                <SelectItem value="rules">Rules</SelectItem>
                <SelectItem value="faq">FAQ</SelectItem>
                <SelectItem value="internal_process">Internal Process</SelectItem>
              </SelectContent>
            </Select>

            <ObjectUploader
              maxNumberOfFiles={5}
              maxFileSize={20971520}
              onGetUploadParameters={async (file) => {
                const res = await fetch("/api/uploads/request-url", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    name: file.name,
                    size: file.size,
                    contentType: file.type,
                  }),
                });
                const { uploadURL } = await res.json();
                return {
                  method: "PUT" as const,
                  url: uploadURL,
                  headers: { "Content-Type": file.type },
                };
              }}
              onComplete={handleUploadComplete}
            >
              <Upload className="h-4 w-4 mr-2" />
              Upload Documents
            </ObjectUploader>
          </div>
        </CardContent>
      </Card>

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

        <Select value={selectedType} onValueChange={setSelectedType}>
          <SelectTrigger className="w-48" data-testid="select-filter-type">
            <SelectValue placeholder="Filter by type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            <SelectItem value="pricing">Pricing</SelectItem>
            <SelectItem value="rules">Rules</SelectItem>
            <SelectItem value="faq">FAQ</SelectItem>
            <SelectItem value="internal_process">Internal Process</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {docsLoading || domainsLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-10 w-10 rounded-lg" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-48" />
                    <Skeleton className="h-3 w-32" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : filteredDocuments.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <BookOpen className="h-12 w-12 text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-medium mb-2">No documents yet</h3>
            <p className="text-sm text-muted-foreground text-center">
              Upload your first document to start building the knowledge base.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredDocuments.map((doc) => (
            <DocumentCard 
              key={doc.id} 
              doc={doc} 
              onDelete={() => deleteMutation.mutate(doc.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
