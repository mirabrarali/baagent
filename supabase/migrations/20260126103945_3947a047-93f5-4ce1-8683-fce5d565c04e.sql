-- Enable realtime for prd_comments table
ALTER PUBLICATION supabase_realtime ADD TABLE public.prd_comments;

-- Enable realtime for prds table (for live PRD content updates)
ALTER PUBLICATION supabase_realtime ADD TABLE public.prds;