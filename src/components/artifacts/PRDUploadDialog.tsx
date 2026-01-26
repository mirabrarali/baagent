import React, { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { FileUp, FileText, Loader2, Layers, Code, Combine } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { useQueryClient } from '@tanstack/react-query';

interface PRDUploadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
}

type StoryType = 'combined' | 'separate';
type Step = 'upload' | 'choose' | 'generating';

export function PRDUploadDialog({ open, onOpenChange, projectId }: PRDUploadDialogProps) {
  const [step, setStep] = useState<Step>('upload');
  const [prdContent, setPrdContent] = useState<string>('');
  const [fileName, setFileName] = useState<string>('');
  const [storyType, setStoryType] = useState<StoryType>('combined');
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const queryClient = useQueryClient();

  const extractTextFromFile = async (file: File): Promise<string> => {
    // For text files, read directly
    if (file.type === 'text/plain' || file.name.endsWith('.txt') || file.name.endsWith('.md')) {
      return await file.text();
    }

    // For PDF files, we'll use a simple approach
    // In production, you might want to use pdf.js or send to backend
    if (file.type === 'application/pdf') {
      // Read as array buffer and try basic extraction
      const arrayBuffer = await file.arrayBuffer();
      const bytes = new Uint8Array(arrayBuffer);
      
      // Simple PDF text extraction (basic approach)
      // This works for simple text PDFs, not scanned documents
      let text = '';
      try {
        const decoder = new TextDecoder('utf-8', { fatal: false });
        const pdfText = decoder.decode(bytes);
        
        // Extract text between stream markers (simplified)
        const streamMatches = pdfText.match(/stream[\r\n]+([\s\S]*?)endstream/g);
        if (streamMatches) {
          for (const match of streamMatches) {
            const content = match.replace(/stream[\r\n]+/, '').replace(/endstream$/, '');
            // Filter printable characters
            const printable = content.replace(/[^\x20-\x7E\r\n]/g, ' ').trim();
            if (printable.length > 20) {
              text += printable + '\n';
            }
          }
        }
        
        // If we got very little text, it might be a scanned PDF
        if (text.length < 100) {
          return `[PDF Document: ${file.name}]\n\nNote: This PDF may contain scanned images. For best results, please copy-paste the text content or use a text-based document format.\n\nExtracted content:\n${text}`;
        }
      } catch (e) {
        console.error('PDF extraction error:', e);
      }
      
      return text || `[PDF Document: ${file.name}] - Could not extract text. Please use a text-based format.`;
    }

    // For DOCX, we need more complex parsing - suggest text format
    if (file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
      // Simple DOCX text extraction
      try {
        const arrayBuffer = await file.arrayBuffer();
        const bytes = new Uint8Array(arrayBuffer);
        const decoder = new TextDecoder('utf-8', { fatal: false });
        const content = decoder.decode(bytes);
        
        // Extract text from XML content
        const textMatches = content.match(/<w:t[^>]*>([^<]*)<\/w:t>/g);
        if (textMatches) {
          const text = textMatches
            .map(m => m.replace(/<[^>]+>/g, ''))
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim();
          
          if (text.length > 50) {
            return text;
          }
        }
      } catch (e) {
        console.error('DOCX extraction error:', e);
      }
      
      return `[DOCX Document: ${file.name}] - Limited text extraction. For best results, please copy-paste the text content.`;
    }

    // Fallback: try to read as text
    try {
      return await file.text();
    } catch {
      return `[Document: ${file.name}] - Could not extract text content.`;
    }
  };

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    if (acceptedFiles.length === 0) return;

    const file = acceptedFiles[0];
    setIsProcessing(true);
    setProgress(20);
    setFileName(file.name);

    try {
      setProgress(40);
      const text = await extractTextFromFile(file);
      setProgress(80);
      
      if (text.length < 50) {
        toast({
          title: 'Could not extract text',
          description: 'The file appears to be empty or unreadable. Please try a different format.',
          variant: 'destructive',
        });
        setIsProcessing(false);
        return;
      }

      setPrdContent(text);
      setProgress(100);
      
      // Move to story type selection
      setTimeout(() => {
        setStep('choose');
        setIsProcessing(false);
      }, 300);
    } catch (error) {
      console.error('File processing error:', error);
      toast({
        title: 'Error processing file',
        description: 'Failed to read the file. Please try a different format.',
        variant: 'destructive',
      });
      setIsProcessing(false);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'text/plain': ['.txt'],
      'text/markdown': ['.md'],
      'application/pdf': ['.pdf'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
    },
    maxFiles: 1,
    disabled: isProcessing,
  });

  const handleGenerate = async () => {
    setStep('generating');
    setProgress(0);

    try {
      setProgress(30);
      
      const { data, error } = await supabase.functions.invoke('generate-stories-from-prd', {
        body: {
          projectId,
          prdContent,
          storyType,
        },
      });

      setProgress(90);

      if (error) throw error;

      if (data.error) {
        throw new Error(data.error);
      }

      setProgress(100);
      
      // Invalidate artifacts query to refresh the list
      await queryClient.invalidateQueries({ queryKey: ['artifacts', projectId] });

      toast({
        title: 'User stories generated!',
        description: `Created ${data.summary.epics} epics and ${data.summary.stories} user stories from your PRD.`,
      });

      // Reset and close
      handleClose();
    } catch (error) {
      console.error('Generation error:', error);
      toast({
        title: 'Error generating stories',
        description: error instanceof Error ? error.message : 'Failed to generate user stories. Please try again.',
        variant: 'destructive',
      });
      setStep('choose');
    }
  };

  const handleClose = () => {
    setStep('upload');
    setPrdContent('');
    setFileName('');
    setStoryType('combined');
    setProgress(0);
    setIsProcessing(false);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {step === 'upload' && 'Upload PRD Document'}
            {step === 'choose' && 'Story Generation Options'}
            {step === 'generating' && 'Generating User Stories'}
          </DialogTitle>
          <DialogDescription>
            {step === 'upload' && 'Upload your PRD document to automatically generate user stories with acceptance criteria.'}
            {step === 'choose' && 'Choose how you want the user stories to be structured.'}
            {step === 'generating' && 'AI is analyzing your PRD and creating user stories...'}
          </DialogDescription>
        </DialogHeader>

        {step === 'upload' && (
          <div className="py-4">
            <div
              {...getRootProps()}
              className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all duration-200 ${
                isDragActive
                  ? 'border-primary bg-primary/5'
                  : isProcessing
                  ? 'border-muted bg-muted/20 cursor-wait'
                  : 'border-border hover:border-primary/50 hover:bg-muted/50'
              }`}
            >
              <input {...getInputProps()} />
              <div className="flex flex-col items-center gap-3">
                {isProcessing ? (
                  <>
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                    <p className="font-medium">Processing {fileName}...</p>
                    <Progress value={progress} className="w-48" />
                  </>
                ) : (
                  <>
                    <div className="p-3 rounded-full bg-primary/10">
                      <FileUp className="h-6 w-6 text-primary" />
                    </div>
                    {isDragActive ? (
                      <p className="text-primary font-medium">Drop your PRD here...</p>
                    ) : (
                      <>
                        <p className="font-medium">Drag & drop your PRD document</p>
                        <p className="text-sm text-muted-foreground">
                          Supports PDF, DOCX, TXT, and Markdown
                        </p>
                      </>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {step === 'choose' && (
          <div className="py-4 space-y-4">
            <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
              <FileText className="h-5 w-5 text-primary" />
              <div className="flex-1 min-w-0">
                <p className="font-medium truncate">{fileName}</p>
                <p className="text-sm text-muted-foreground">
                  {prdContent.length.toLocaleString()} characters extracted
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <Label className="text-base font-medium">How should we structure the user stories?</Label>
              
              <RadioGroup value={storyType} onValueChange={(v) => setStoryType(v as StoryType)}>
                <div 
                  className={`flex items-start gap-3 p-4 rounded-lg border-2 cursor-pointer transition-colors ${
                    storyType === 'combined' ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/30'
                  }`}
                  onClick={() => setStoryType('combined')}
                >
                  <RadioGroupItem value="combined" id="combined" className="mt-1" />
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <Combine className="h-4 w-4 text-primary" />
                      <Label htmlFor="combined" className="font-medium cursor-pointer">
                        Combined Stories
                      </Label>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">
                      Each story includes both UI and backend work as a single full-stack feature.
                    </p>
                  </div>
                </div>

                <div 
                  className={`flex items-start gap-3 p-4 rounded-lg border-2 cursor-pointer transition-colors ${
                    storyType === 'separate' ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/30'
                  }`}
                  onClick={() => setStoryType('separate')}
                >
                  <RadioGroupItem value="separate" id="separate" className="mt-1" />
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <Layers className="h-4 w-4 text-accent" />
                      <Label htmlFor="separate" className="font-medium cursor-pointer">
                        Separate UI & Backend Stories
                      </Label>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">
                      Create distinct stories for frontend and backend work, ideal for specialized teams.
                    </p>
                  </div>
                </div>
              </RadioGroup>
            </div>
          </div>
        )}

        {step === 'generating' && (
          <div className="py-8 flex flex-col items-center gap-4">
            <div className="relative">
              <Loader2 className="h-12 w-12 animate-spin text-primary" />
              <Code className="h-5 w-5 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-primary" />
            </div>
            <div className="text-center">
              <p className="font-medium">Analyzing PRD content...</p>
              <p className="text-sm text-muted-foreground mt-1">
                Creating epics and user stories with acceptance criteria
              </p>
            </div>
            <Progress value={progress} className="w-64" />
          </div>
        )}

        <DialogFooter>
          {step === 'upload' && (
            <Button variant="outline" onClick={handleClose}>
              Cancel
            </Button>
          )}
          
          {step === 'choose' && (
            <>
              <Button variant="outline" onClick={() => setStep('upload')}>
                Back
              </Button>
              <Button onClick={handleGenerate} className="gradient-primary text-primary-foreground">
                Generate Stories
              </Button>
            </>
          )}
          
          {step === 'generating' && (
            <Button variant="outline" disabled>
              Please wait...
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
