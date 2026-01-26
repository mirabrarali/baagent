-- Fix 1: Add missing UPDATE policy for documents table
CREATE POLICY "Users can update own documents" 
ON public.documents 
FOR UPDATE 
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Fix 2: Add direct project_id reference to knowledge_chunks for more robust access control
ALTER TABLE public.knowledge_chunks 
ADD COLUMN project_id uuid REFERENCES public.projects(id) ON DELETE CASCADE;

-- Backfill project_id from documents table
UPDATE public.knowledge_chunks kc
SET project_id = d.project_id
FROM public.documents d
WHERE kc.document_id = d.id;

-- Make project_id NOT NULL after backfill
ALTER TABLE public.knowledge_chunks 
ALTER COLUMN project_id SET NOT NULL;

-- Drop old complex RLS policies
DROP POLICY IF EXISTS "Users can delete own knowledge chunks" ON public.knowledge_chunks;
DROP POLICY IF EXISTS "Users can insert own knowledge chunks" ON public.knowledge_chunks;
DROP POLICY IF EXISTS "Users can view own knowledge chunks" ON public.knowledge_chunks;

-- Create simpler, more robust RLS policies using direct project_id reference
CREATE POLICY "Users can view own knowledge chunks" 
ON public.knowledge_chunks 
FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM public.projects 
  WHERE projects.id = knowledge_chunks.project_id 
  AND projects.user_id = auth.uid()
));

CREATE POLICY "Users can insert own knowledge chunks" 
ON public.knowledge_chunks 
FOR INSERT 
WITH CHECK (EXISTS (
  SELECT 1 FROM public.projects 
  WHERE projects.id = knowledge_chunks.project_id 
  AND projects.user_id = auth.uid()
));

CREATE POLICY "Users can delete own knowledge chunks" 
ON public.knowledge_chunks 
FOR DELETE 
USING (EXISTS (
  SELECT 1 FROM public.projects 
  WHERE projects.id = knowledge_chunks.project_id 
  AND projects.user_id = auth.uid()
));