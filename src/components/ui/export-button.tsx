import { Download, FileText, FileSpreadsheet, File, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface ExportButtonProps {
  projectId: string;
  projectName: string;
  disabled?: boolean;
}

export function ExportButton({ projectId, projectName, disabled }: ExportButtonProps) {
  const [isExporting, setIsExporting] = useState(false);
  const [exportType, setExportType] = useState<string | null>(null);
  const { toast } = useToast();

  const handleExport = async (type: "markdown" | "json" | "csv" | "jira") => {
    setIsExporting(true);
    setExportType(type);

    try {
      const { data, error } = await supabase.functions.invoke("export", {
        body: { 
          projectId, 
          type,
          includeArtifacts: true,
          includePRD: true,
          includeEstimates: true,
        },
      });

      if (error) throw error;

      // Create and download file
      const blob = new Blob([data.content], { type: data.contentType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = data.fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast({
        title: "Export successful",
        description: `${projectName} exported as ${type.toUpperCase()}`,
      });
    } catch (error) {
      console.error("Export error:", error);
      toast({
        title: "Export failed",
        description: "There was an error exporting your project.",
        variant: "destructive",
      });
    } finally {
      setIsExporting(false);
      setExportType(null);
    }
  };

  const exportOptions = [
    { type: "markdown" as const, label: "Markdown (.md)", icon: FileText },
    { type: "json" as const, label: "JSON (.json)", icon: File },
    { type: "csv" as const, label: "CSV (.csv)", icon: FileSpreadsheet },
    { type: "jira" as const, label: "Jira Import (.csv)", icon: FileSpreadsheet },
  ];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" disabled={disabled || isExporting}>
          {isExporting ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Download className="mr-2 h-4 w-4" />
          )}
          Export
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48 bg-popover border">
        {exportOptions.map(({ type, label, icon: Icon }) => (
          <DropdownMenuItem
            key={type}
            onClick={() => handleExport(type)}
            disabled={isExporting}
            className="cursor-pointer"
          >
            {isExporting && exportType === type ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Icon className="mr-2 h-4 w-4" />
            )}
            {label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
