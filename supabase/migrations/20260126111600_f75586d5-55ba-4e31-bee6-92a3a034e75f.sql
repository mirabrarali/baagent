-- Add 'paused' to the project_status enum
ALTER TYPE public.project_status ADD VALUE IF NOT EXISTS 'paused';