export type ProjectStatus = 'draft' | 'in_progress' | 'paused' | 'completed';
export type ConfidenceLevel = 'high' | 'medium' | 'low';
export type ArtifactType = 'epic' | 'user_story' | 'test_case' | 'acceptance_criteria';

export interface Profile {
  id: string;
  user_id: string;
  email: string;
  full_name: string | null;
  company: string | null;
  role: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface Project {
  id: string;
  user_id: string;
  name: string;
  domain: string | null;
  description: string | null;
  problem_statement: string | null;
  target_users: string | null;
  constraints: string | null;
  timeline_goal: string | null;
  status: ProjectStatus;
  created_at: string;
  updated_at: string;
}

export interface Document {
  id: string;
  project_id: string;
  user_id: string;
  file_name: string;
  file_type: string;
  file_size: number;
  storage_path: string;
  extracted_text: string | null;
  created_at: string;
}

export interface QuestionCategory {
  id: string;
  name: string;
  description: string | null;
  display_order: number;
}

export interface Question {
  id: string;
  category_id: string;
  question_text: string;
  description: string | null;
  display_order: number;
  is_required: boolean;
}

export interface ProjectAnswer {
  id: string;
  project_id: string;
  question_id: string;
  answer: string | null;
  ai_generated_answer: string | null;
  confidence: ConfidenceLevel | null;
  is_edited: boolean;
  created_at: string;
  updated_at: string;
}

export interface PRDContent {
  overview?: string;
  objectives?: string;
  personas?: string;
  userJourneys?: string;
  functionalRequirements?: string;
  nonFunctionalRequirements?: string;
  assumptions?: string;
  risks?: string;
  outOfScope?: string;
  successMetrics?: string;
}

export interface PRD {
  id: string;
  project_id: string;
  version: number;
  content: PRDContent;
  is_current: boolean;
  created_at: string;
  updated_at: string;
}

export interface ArtifactContent {
  acceptanceCriteria?: string[];
  edgeCases?: string[];
  testSteps?: string[];
  expectedResult?: string;
  priority?: 'high' | 'medium' | 'low';
  storyPoints?: number;
}

export interface Artifact {
  id: string;
  project_id: string;
  type: ArtifactType;
  parent_id: string | null;
  title: string;
  description: string | null;
  content: ArtifactContent;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface Estimate {
  id: string;
  project_id: string;
  artifact_id: string | null;
  feature_name: string;
  effort_hours: number;
  hourly_rate: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface ResourceRate {
  id: string;
  project_id: string;
  resource_type: string;
  hourly_rate: number;
  created_at: string;
}

export interface ChatMessage {
  id: string;
  project_id: string;
  user_id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}
