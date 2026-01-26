import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useProjects } from '@/hooks/useProjects';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useKeyboardShortcuts } from '@/hooks/use-keyboard-shortcuts';
import { DashboardStatSkeleton, ProjectCardSkeleton } from '@/components/ui/loading-skeletons';
import { CircularProgress } from '@/components/ui/progress-indicators';
import { StatusBadge } from '@/components/ui/badges';
import { EmptyState } from '@/components/ui/empty-state';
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
  Keyboard,
} from 'lucide-react';

export default function DashboardPage() {
  const navigate = useNavigate();
  const { projects, isLoading } = useProjects();
  const { profile } = useAuth();

  // Keyboard shortcuts
  useKeyboardShortcuts([
    { key: 'n', ctrlKey: true, description: 'New project', action: () => navigate('/projects/new') },
    { key: 'p', ctrlKey: true, description: 'Go to projects', action: () => navigate('/projects') },
  ]);

  const recentProjects = projects.slice(0, 3);
  const totalProjects = projects.length;
  const completedProjects = projects.filter(p => p.status === 'completed').length;
  const inProgressProjects = projects.filter(p => p.status === 'in_progress').length;
  const pausedProjects = projects.filter(p => p.status === 'paused').length;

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
      icon: TrendingUp,
      color: 'text-success',
      bgColor: 'bg-success/10',
    },
    {
      title: 'Paused',
      value: pausedProjects,
      icon: Clock,
      color: 'text-warning',
      bgColor: 'bg-warning/10',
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
    <div className="space-y-6 md:space-y-8 animate-fade-in">
      {/* Welcome Section */}
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
            Welcome back, {profile?.full_name?.split(' ')[0] || 'there'}! 👋
          </h1>
          <p className="text-muted-foreground mt-1 text-sm md:text-base">
            Here's what's happening with your PRD projects.
          </p>
        </div>
        <Button
          onClick={() => navigate('/projects/new')}
          className="gradient-primary text-primary-foreground hover:opacity-90 transition-opacity gap-2 w-full sm:w-auto touch-manipulation"
        >
          <Plus className="h-4 w-4" />
          New Project
        </Button>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-3 grid-cols-1 sm:grid-cols-3">
        {stats.map((stat) => (
          <Card key={stat.title} className="card-hover">
            <CardContent className="flex items-center gap-4 p-4 md:p-6">
              <div className={`p-2.5 md:p-3 rounded-xl ${stat.bgColor}`}>
                <stat.icon className={`h-5 w-5 md:h-6 md:w-6 ${stat.color}`} />
              </div>
              <div>
                <p className="text-xs md:text-sm text-muted-foreground">{stat.title}</p>
                <p className="text-xl md:text-2xl font-bold">{stat.value}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Quick Actions */}
      <div className="grid gap-3 grid-cols-1 sm:grid-cols-2">
        {quickActions.map((action) => (
          <Card
            key={action.title}
            className="cursor-pointer card-hover border-border/50 overflow-hidden group touch-manipulation active:scale-[0.98] transition-transform"
            onClick={action.onClick}
          >
            <CardContent className="p-4 md:p-6 flex items-center gap-4">
              <div className={`p-3 md:p-4 rounded-xl ${action.gradient} shadow-glow`}>
                <action.icon className="h-5 w-5 md:h-6 md:w-6 text-primary-foreground" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-sm md:text-base">{action.title}</h3>
                <p className="text-xs md:text-sm text-muted-foreground truncate">{action.description}</p>
              </div>
              <ArrowRight className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors shrink-0" />
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Recent Projects */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg md:text-xl font-semibold">Recent Projects</h2>
          {projects.length > 3 && (
            <Button variant="ghost" size="sm" onClick={() => navigate('/projects')} className="touch-manipulation">
              View all
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          )}
        </div>

        {isLoading ? (
          <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <ProjectCardSkeleton key={i} />
            ))}
          </div>
        ) : recentProjects.length > 0 ? (
          <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            {recentProjects.map((project) => (
              <Card
                key={project.id}
                className="cursor-pointer card-hover touch-manipulation active:scale-[0.98] transition-transform"
                onClick={() => navigate(`/projects/${project.id}/knowledge`)}
              >
                <CardHeader className="pb-2 p-4 md:p-6 md:pb-2">
                  <CardTitle className="text-base md:text-lg truncate">{project.name}</CardTitle>
                  <CardDescription className="truncate text-xs md:text-sm">
                    {project.domain || 'No domain specified'}
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-4 pt-0 md:p-6 md:pt-0">
                  <div className="flex items-center justify-between text-sm">
                    <StatusBadge status={project.status as any} />
                    <span className="text-muted-foreground text-xs">
                      {new Date(project.updated_at).toLocaleDateString()}
                    </span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <EmptyState
            type="projects"
            onAction={() => navigate('/projects/new')}
          />
        )}
      </div>

      {/* Getting Started */}
      {projects.length === 0 && (
        <Card className="bg-gradient-to-br from-primary/5 to-accent/5 border-primary/20">
          <CardContent className="p-4 md:p-6">
            <h3 className="text-base md:text-lg font-semibold mb-4">Getting Started with BA.ai</h3>
            <div className="grid gap-4 grid-cols-2 md:grid-cols-4">
              {[
                { step: '1', title: 'Create Project', desc: 'Set up your project details' },
                { step: '2', title: 'Upload Docs', desc: 'Add your requirements' },
                { step: '3', title: 'Answer Questions', desc: 'AI helps fill gaps' },
                { step: '4', title: 'Generate PRD', desc: 'Get your complete PRD' },
              ].map((item) => (
                <div key={item.step} className="flex flex-col sm:flex-row gap-2 sm:gap-3">
                  <div className="flex h-7 w-7 md:h-8 md:w-8 items-center justify-center rounded-full gradient-primary text-primary-foreground text-xs md:text-sm font-bold shrink-0">
                    {item.step}
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium text-xs md:text-sm truncate">{item.title}</p>
                    <p className="text-xs text-muted-foreground line-clamp-2">{item.desc}</p>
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
