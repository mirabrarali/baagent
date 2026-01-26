import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AppLayout } from "@/components/layout/AppLayout";
import AuthPage from "@/pages/AuthPage";
import DashboardPage from "@/pages/DashboardPage";
import ProjectsPage from "@/pages/ProjectsPage";
import ProjectFormPage from "@/pages/ProjectFormPage";
import KnowledgePage from "@/pages/KnowledgePage";
import QuestionsPage from "@/pages/QuestionsPage";
import PRDPage from "@/pages/PRDPage";
import ArtifactsPage from "@/pages/ArtifactsPage";
import TestCasesPage from "@/pages/TestCasesPage";
import EstimatesPage from "@/pages/EstimatesPage";
import ChatPage from "@/pages/ChatPage";
import SettingsPage from "@/pages/SettingsPage";
import NotFound from "@/pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider>
      <AuthProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <Routes>
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              
              <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/projects" element={<ProjectsPage />} />
                <Route path="/projects/new" element={<ProjectFormPage />} />
                <Route path="/projects/:projectId/edit" element={<ProjectFormPage />} />
                <Route path="/projects/:projectId/knowledge" element={<KnowledgePage />} />
                <Route path="/projects/:projectId/questions" element={<QuestionsPage />} />
                <Route path="/projects/:projectId/prd" element={<PRDPage />} />
                <Route path="/projects/:projectId/artifacts" element={<ArtifactsPage />} />
                <Route path="/projects/:projectId/test-cases" element={<TestCasesPage />} />
                <Route path="/projects/:projectId/estimates" element={<EstimatesPage />} />
                <Route path="/projects/:projectId/chat" element={<ChatPage />} />
                <Route path="/settings" element={<SettingsPage />} />
              </Route>
              
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </TooltipProvider>
      </AuthProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
