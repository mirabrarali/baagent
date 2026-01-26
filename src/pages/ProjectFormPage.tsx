import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useProjects, useProject } from '@/hooks/useProjects';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { ArrowLeft, Loader2, Sparkles } from 'lucide-react';

export default function ProjectFormPage() {
  const navigate = useNavigate();
  const { projectId } = useParams();
  const isEditing = !!projectId;

  const { createProject, updateProject } = useProjects();
  const { data: existingProject, isLoading: isLoadingProject } = useProject(projectId);

  const [formData, setFormData] = useState({
    name: '',
    domain: '',
    description: '',
    problem_statement: '',
    target_users: '',
    constraints: '',
    timeline_goal: '',
  });

  React.useEffect(() => {
    if (existingProject) {
      setFormData({
        name: existingProject.name || '',
        domain: existingProject.domain || '',
        description: existingProject.description || '',
        problem_statement: existingProject.problem_statement || '',
        target_users: existingProject.target_users || '',
        constraints: existingProject.constraints || '',
        timeline_goal: existingProject.timeline_goal || '',
      });
    }
  }, [existingProject]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (isEditing && projectId) {
      await updateProject.mutateAsync({
        id: projectId,
        ...formData,
      });
      navigate(`/projects/${projectId}/knowledge`);
    } else {
      const project = await createProject.mutateAsync(formData);
      navigate(`/projects/${project.id}/knowledge`);
    }
  };

  const isLoading = createProject.isPending || updateProject.isPending;

  if (isEditing && isLoadingProject) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-fade-in">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {isEditing ? 'Edit Project' : 'Create New Project'}
          </h1>
          <p className="text-muted-foreground">
            {isEditing ? 'Update your project details' : 'Set up your PRD project'}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              Project Details
            </CardTitle>
            <CardDescription>
              Provide information about your project. This will help the AI generate better PRDs.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="name">Project Name *</Label>
                <Input
                  id="name"
                  placeholder="e.g., Mobile Banking App"
                  value={formData.name}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="domain">Domain</Label>
                <Input
                  id="domain"
                  placeholder="e.g., FinTech, Healthcare"
                  value={formData.domain}
                  onChange={(e) => setFormData(prev => ({ ...prev, domain: e.target.value }))}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="Brief description of your project..."
                value={formData.description}
                onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                rows={3}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="problem_statement">Problem Statement</Label>
              <Textarea
                id="problem_statement"
                placeholder="What problem are you trying to solve?"
                value={formData.problem_statement}
                onChange={(e) => setFormData(prev => ({ ...prev, problem_statement: e.target.value }))}
                rows={3}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="target_users">Target Users</Label>
              <Textarea
                id="target_users"
                placeholder="Who are the primary users of this product?"
                value={formData.target_users}
                onChange={(e) => setFormData(prev => ({ ...prev, target_users: e.target.value }))}
                rows={2}
              />
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="constraints">Constraints</Label>
                <Textarea
                  id="constraints"
                  placeholder="Budget, technical, or other limitations..."
                  value={formData.constraints}
                  onChange={(e) => setFormData(prev => ({ ...prev, constraints: e.target.value }))}
                  rows={2}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="timeline_goal">Timeline Goal</Label>
                <Input
                  id="timeline_goal"
                  placeholder="e.g., Q2 2024"
                  value={formData.timeline_goal}
                  onChange={(e) => setFormData(prev => ({ ...prev, timeline_goal: e.target.value }))}
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4">
              <Button type="button" variant="outline" onClick={() => navigate(-1)}>
                Cancel
              </Button>
              <Button
                type="submit"
                className="gradient-primary text-primary-foreground"
                disabled={isLoading || !formData.name.trim()}
              >
                {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {isEditing ? 'Save Changes' : 'Create Project'}
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>
    </div>
  );
}
