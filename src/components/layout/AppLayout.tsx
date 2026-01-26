import React from 'react';
import { useParams, Outlet } from 'react-router-dom';
import { SidebarProvider, SidebarTrigger, SidebarInset, useSidebar } from '@/components/ui/sidebar';
import { AppSidebar } from './AppSidebar';
import { ThemeToggle } from './ThemeToggle';
import { useIsMobile } from '@/hooks/use-mobile';
import { cn } from '@/lib/utils';

function MainContent() {
  const { projectId } = useParams();
  const isMobile = useIsMobile();
  const { state, setOpenMobile } = useSidebar();

  return (
    <div className="flex min-h-screen w-full">
      <AppSidebar projectId={projectId} />
      <SidebarInset className="flex flex-col flex-1 min-w-0">
        <header className={cn(
          "h-14 border-b border-border/50 flex items-center justify-between px-4",
          "bg-background/80 backdrop-blur-sm sticky top-0 z-30",
          "safe-area-inset-top"
        )}>
          <SidebarTrigger className="-ml-2 touch-manipulation" />
          <ThemeToggle />
        </header>
        <main className={cn(
          "flex-1 overflow-auto",
          isMobile ? "p-4 pb-20" : "p-6",
          "safe-area-inset-bottom"
        )}>
          <Outlet />
        </main>
      </SidebarInset>
    </div>
  );
}

export function AppLayout() {
  const isMobile = useIsMobile();

  return (
    <SidebarProvider defaultOpen={!isMobile}>
      <MainContent />
    </SidebarProvider>
  );
}
