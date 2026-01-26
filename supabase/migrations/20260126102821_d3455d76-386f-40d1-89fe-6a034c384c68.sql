-- Create PRD comments table for inline collaboration
CREATE TABLE public.prd_comments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  prd_id UUID NOT NULL REFERENCES public.prds(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  section_key TEXT NOT NULL,
  content TEXT NOT NULL,
  is_resolved BOOLEAN NOT NULL DEFAULT false,
  parent_id UUID REFERENCES public.prd_comments(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.prd_comments ENABLE ROW LEVEL SECURITY;

-- Create RLS policies - users can view comments on PRDs they have access to
CREATE POLICY "Users can view comments on their PRDs"
  ON public.prd_comments
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.prds p
      JOIN public.projects proj ON proj.id = p.project_id
      WHERE p.id = prd_comments.prd_id AND proj.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert comments on their PRDs"
  ON public.prd_comments
  FOR INSERT
  WITH CHECK (
    auth.uid() = user_id AND
    EXISTS (
      SELECT 1 FROM public.prds p
      JOIN public.projects proj ON proj.id = p.project_id
      WHERE p.id = prd_comments.prd_id AND proj.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update their own comments"
  ON public.prd_comments
  FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own comments"
  ON public.prd_comments
  FOR DELETE
  USING (auth.uid() = user_id);

-- Create updated_at trigger
CREATE TRIGGER update_prd_comments_updated_at
  BEFORE UPDATE ON public.prd_comments
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Create index for faster queries
CREATE INDEX idx_prd_comments_prd_section ON public.prd_comments(prd_id, section_key);
CREATE INDEX idx_prd_comments_parent ON public.prd_comments(parent_id);