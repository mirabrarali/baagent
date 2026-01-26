import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useProjects } from '@/hooks/useProjects';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import {
  FolderKanban,
  FileText,
  Package,
  MessageSquare,
  Plus,
  ArrowRight,
  Sparkles,
  TrendingUp,
  Clock,
} from 'lucide-react';

export default function DashboardPage() {
  const navigate = useNavigate();
  const { projects, isLoading } = useProjects();
  const { profile } = useAuth();

  const recentProjects = projects.slice(0, 3);
  const totalProjects = projects.length;
  const completedProjects = projects.filter(p => p.status === 'completed').length;
  const inProgressProjects = projects.filter(p => p.status === 'in_progress').length;

  const stats = [
    {
      title: 'Total Projects',
      value: totalProjects,
      icon: FolderKanban,
      color: 'text-primary',
      bgColor: 'bg-primary/10',
    },
    {
      title: 'In Progress',
      value: inProgressProjects,
      icon: Clock,
      color: 'text-warning',
      bgColor: 'bg-warning/10',
    },
    {
      title: 'Completed',
      value: completedProjects,
      icon: TrendingUp,
      color: 'text-success',
      bgColor: 'bg-success/10',
    },
  ];

  const quickActions = [
    {
      title: 'New Project',
      description: 'Start a new PRD project',
      icon: Plus,
      onClick: () => navigate('/projects/new'),
      gradient: 'gradient-primary',
    },
    {
      title: 'View Projects',
      description: 'Manage your existing projects',
      icon: FolderKanban,
      onClick: () => navigate('/projects'),
      gradient: 'gradient-accent',
    },
  ];

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Welcome Section */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Welcome back, {profile?.full_name?.split(' ')[0] || 'there'}! 👋
          </h1>
          <p className="text-muted-foreground mt-1">
            Here's what's happening with your PRD projects.
          </p>
        </div>
        <Button
          onClick={() => navigate('/projects/new')}
          className="gradient-primary text-primary-foreground hover:opacity-90 transition-opacity gap-2"
        >
          <Plus className="h-4 w-4" />
          New Project
        </Button>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-3">
        {stats.map((stat) => (
          <Card key={stat.title} className="card-hover">
            <CardContent className="flex items-center gap-4 p-6">
              <div className={`p-3 rounded-xl ${stat.bgColor}`}>
                <stat.icon className={`h-6 w-6 ${stat.color}`} />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">{stat.title}</p>
                <p className="text-2xl font-bold">{stat.value}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Quick Actions */}
      <div className="grid gap-4 md:grid-cols-2">
        {quickActions.map((action) => (
          <Card
            key={action.title}
            className="cursor-pointer card-hover border-border/50 overflow-hidden group"
            onClick={action.onClick}
          >
            <CardContent className="p-6 flex items-center gap-4">
              <div className={`p-4 rounded-xl ${action.gradient} shadow-glow`}>
                <action.icon className="h-6 w-6 text-primary-foreground" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold">{action.title}</h3>
                <p className="text-sm text-muted-foreground">{action.description}</p>
              </div>
              <ArrowRight className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors" />
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Recent Projects */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold">Recent Projects</h2>
          {projects.length > 3 && (
            <Button variant="ghost" size="sm" onClick={() => navigate('/projects')}>
              View all
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          )}
        </div>

        {isLoading ? (
          <div className="grid gap-4 md:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="animate-pulse">
                <CardContent className="p-6 space-y-4">
                  <div className="h-4 bg-muted rounded w-3/4" />
                  <div className="h-3 bg-muted rounded w-1/2" />
                  <div className="h-2 bg-muted rounded" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : recentProjects.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-3">
            {recentProjects.map((project) => (
              <Card
                key={project.id}
                className="cursor-pointer card-hover"
                onClick={() => navigate(`/projects/${project.id}/knowledge`)}
              >
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg truncate">{project.name}</CardTitle>
                  <CardDescription className="truncate">
                    {project.domain || 'No domain specified'}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between text-sm">
                    <span
                      className={`px-2 py-1 rounded-full text-xs font-medium ${
                        project.status === 'completed'
                          ? 'bg-success/10 text-success'
                          : project.status === 'in_progress'
                          ? 'bg-warning/10 text-warning'
                          : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {project.status.replace('_', ' ')}
                    </span>
                    <span className="text-muted-foreground text-xs">
                      {new Date(project.updated_at).toLocaleDateString()}
                    </span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <div className="p-4 rounded-full bg-primary/10 mb-4">
                <Sparkles className="h-8 w-8 text-primary" />
              </div>
              <h3 className="font-semibold mb-2">No projects yet</h3>
              <p className="text-muted-foreground mb-4 max-w-sm">
                Create your first project to start generating AI-powered PRDs.
              </p>
              <Button onClick={() => navigate('/projects/new')} className="gap-2">
                <Plus className="h-4 w-4" />
                Create Project
              </Button>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Getting Started */}
      {projects.length === 0 && (
        <Card className="bg-gradient-to-br from-primary/5 to-accent/5 border-primary/20">
          <CardContent className="p-6">
            <h3 className="text-lg font-semibold mb-4">Getting Started with PRD.ai</h3>
            <div className="grid gap-4 md:grid-cols-4">
              {[
                { step: '1', title: 'Create Project', desc: 'Set up your project details' },
                { step: '2', title: 'Upload Docs', desc: 'Add your requirements and notes' },
                { step: '3', title: 'Answer Questions', desc: 'AI helps fill in the gaps' },
                { step: '4', title: 'Generate PRD', desc: 'Get your complete PRD' },
              ].map((item) => (
                <div key={item.step} className="flex gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full gradient-primary text-primary-foreground text-sm font-bold shrink-0">
                    {item.step}
                  </div>
                  <div>
                    <p className="font-medium text-sm">{item.title}</p>
                    <p className="text-xs text-muted-foreground">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
