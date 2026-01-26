import React from 'react';
import { useParams, Outlet } from 'react-router-dom';
import { SidebarProvider, SidebarTrigger, SidebarInset } from '@/components/ui/sidebar';
import { AppSidebar } from './AppSidebar';
import { ThemeToggle } from './ThemeToggle';

export function AppLayout() {
  const { projectId } = useParams();

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full">
        <AppSidebar projectId={projectId} />
        <SidebarInset className="flex flex-col flex-1">
          <header className="h-14 border-b border-border/50 flex items-center justify-between px-4 bg-background/80 backdrop-blur-sm sticky top-0 z-10">
            <SidebarTrigger className="-ml-2" />
            <ThemeToggle />
          </header>
          <main className="flex-1 p-6 overflow-auto">
            <Outlet />
          </main>
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}
