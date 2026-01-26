-- Enable vector extension for embeddings
CREATE EXTENSION IF NOT EXISTS vector;

-- Knowledge chunks table for RAG with embeddings
CREATE TABLE public.knowledge_chunks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  document_id UUID NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  chunk_text TEXT NOT NULL,
  chunk_index INTEGER NOT NULL DEFAULT 0,
  embedding vector(1536),
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Budgets table for project budget tracking
CREATE TABLE public.budgets (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  role_rates JSONB NOT NULL DEFAULT '{}'::jsonb,
  breakdown JSONB NOT NULL DEFAULT '{}'::jsonb,
  total_hours NUMERIC NOT NULL DEFAULT 0,
  total_cost NUMERIC NOT NULL DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Add citations column to project_answers
ALTER TABLE public.project_answers 
ADD COLUMN IF NOT EXISTS citations JSONB DEFAULT '[]'::jsonb;

-- Add soft delete columns to main tables
ALTER TABLE public.projects 
ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE;

ALTER TABLE public.documents 
ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE;

ALTER TABLE public.artifacts 
ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE;

ALTER TABLE public.prds 
ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE;

ALTER TABLE public.estimates 
ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE;

-- Add version tracking to artifacts
ALTER TABLE public.artifacts 
ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1;

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_projects_user_id ON public.projects(user_id);
CREATE INDEX IF NOT EXISTS idx_projects_status ON public.projects(status);
CREATE INDEX IF NOT EXISTS idx_projects_deleted_at ON public.projects(deleted_at) WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_documents_project_id ON public.documents(project_id);
CREATE INDEX IF NOT EXISTS idx_documents_deleted_at ON public.documents(deleted_at) WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_document_id ON public.knowledge_chunks(document_id);

CREATE INDEX IF NOT EXISTS idx_project_answers_project_id ON public.project_answers(project_id);
CREATE INDEX IF NOT EXISTS idx_project_answers_question_id ON public.project_answers(question_id);

CREATE INDEX IF NOT EXISTS idx_artifacts_project_id ON public.artifacts(project_id);
CREATE INDEX IF NOT EXISTS idx_artifacts_type ON public.artifacts(type);
CREATE INDEX IF NOT EXISTS idx_artifacts_parent_id ON public.artifacts(parent_id);
CREATE INDEX IF NOT EXISTS idx_artifacts_deleted_at ON public.artifacts(deleted_at) WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_prds_project_id ON public.prds(project_id);
CREATE INDEX IF NOT EXISTS idx_prds_is_current ON public.prds(is_current) WHERE is_current = true;

CREATE INDEX IF NOT EXISTS idx_estimates_project_id ON public.estimates(project_id);
CREATE INDEX IF NOT EXISTS idx_estimates_artifact_id ON public.estimates(artifact_id);

CREATE INDEX IF NOT EXISTS idx_budgets_project_id ON public.budgets(project_id);

CREATE INDEX IF NOT EXISTS idx_chat_messages_project_id ON public.chat_messages(project_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_created_at ON public.chat_messages(created_at);

-- Enable RLS on new tables
ALTER TABLE public.knowledge_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budgets ENABLE ROW LEVEL SECURITY;

-- RLS policies for knowledge_chunks
CREATE POLICY "Users can view own knowledge chunks"
ON public.knowledge_chunks FOR SELECT
USING (EXISTS (
  SELECT 1 FROM public.documents d
  JOIN public.projects p ON p.id = d.project_id
  WHERE d.id = knowledge_chunks.document_id AND p.user_id = auth.uid()
));

CREATE POLICY "Users can insert own knowledge chunks"
ON public.knowledge_chunks FOR INSERT
WITH CHECK (EXISTS (
  SELECT 1 FROM public.documents d
  JOIN public.projects p ON p.id = d.project_id
  WHERE d.id = knowledge_chunks.document_id AND p.user_id = auth.uid()
));

CREATE POLICY "Users can delete own knowledge chunks"
ON public.knowledge_chunks FOR DELETE
USING (EXISTS (
  SELECT 1 FROM public.documents d
  JOIN public.projects p ON p.id = d.project_id
  WHERE d.id = knowledge_chunks.document_id AND p.user_id = auth.uid()
));

-- RLS policies for budgets
CREATE POLICY "Users can view own budgets"
ON public.budgets FOR SELECT
USING (EXISTS (
  SELECT 1 FROM public.projects p
  WHERE p.id = budgets.project_id AND p.user_id = auth.uid()
));

CREATE POLICY "Users can insert own budgets"
ON public.budgets FOR INSERT
WITH CHECK (EXISTS (
  SELECT 1 FROM public.projects p
  WHERE p.id = budgets.project_id AND p.user_id = auth.uid()
));

CREATE POLICY "Users can update own budgets"
ON public.budgets FOR UPDATE
USING (EXISTS (
  SELECT 1 FROM public.projects p
  WHERE p.id = budgets.project_id AND p.user_id = auth.uid()
));

CREATE POLICY "Users can delete own budgets"
ON public.budgets FOR DELETE
USING (EXISTS (
  SELECT 1 FROM public.projects p
  WHERE p.id = budgets.project_id AND p.user_id = auth.uid()
));

-- Add trigger for budgets updated_at
CREATE TRIGGER update_budgets_updated_at
BEFORE UPDATE ON public.budgets
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();