import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const token = authHeader.replace("Bearer ", "");
    const { data: claims, error: authError } = await supabase.auth.getClaims(token);
    if (authError || !claims?.claims) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
    }

    const { projectId, type = "markdown", includeArtifacts = true, includePRD = true, includeEstimates = true } = await req.json();
    
    if (!projectId) {
      return new Response(JSON.stringify({ error: "projectId required" }), { 
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } 
      });
    }

    // Fetch all project data
    const { data: project } = await supabase
      .from("projects")
      .select("*")
      .eq("id", projectId)
      .single();

    const { data: prd } = await supabase
      .from("prds")
      .select("*")
      .eq("project_id", projectId)
      .eq("is_current", true)
      .maybeSingle();

    const { data: artifacts } = await supabase
      .from("artifacts")
      .select("*")
      .eq("project_id", projectId)
      .order("type")
      .order("display_order");

    const { data: estimates } = await supabase
      .from("estimates")
      .select("*")
      .eq("project_id", projectId);

    let content = "";
    let contentType = "text/plain";
    let fileName = `${project?.name || "project"}-export`;

    switch (type) {
      case "markdown":
        content = generateMarkdown(project, prd, artifacts || [], estimates || [], { includeArtifacts, includePRD, includeEstimates });
        contentType = "text/markdown";
        fileName += ".md";
        break;

      case "csv":
        content = generateCSV(artifacts || []);
        contentType = "text/csv";
        fileName += "-artifacts.csv";
        break;

      case "json":
        content = JSON.stringify({ project, prd, artifacts, estimates }, null, 2);
        contentType = "application/json";
        fileName += ".json";
        break;

      case "jira":
        content = generateJiraCSV(artifacts || []);
        contentType = "text/csv";
        fileName += "-jira.csv";
        break;

      default:
        content = generateMarkdown(project, prd, artifacts || [], estimates || [], { includeArtifacts, includePRD, includeEstimates });
        contentType = "text/markdown";
        fileName += ".md";
    }

    console.log(`Exported project ${projectId} as ${type}`);

    return new Response(JSON.stringify({ 
      content,
      contentType,
      fileName,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    console.error("Export error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

function generateMarkdown(project: any, prd: any, artifacts: any[], estimates: any[], options: any): string {
  let md = `# ${project?.name || "Project"}\n\n`;
  md += `**Domain:** ${project?.domain || "N/A"}\n`;
  md += `**Status:** ${project?.status || "draft"}\n`;
  md += `**Created:** ${project?.created_at || "N/A"}\n\n`;

  if (project?.description) {
    md += `## Description\n${project.description}\n\n`;
  }

  if (project?.problem_statement) {
    md += `## Problem Statement\n${project.problem_statement}\n\n`;
  }

  if (options.includePRD && prd?.content) {
    md += `---\n\n# Product Requirements Document\n\n`;
    const content = prd.content as any;
    
    if (content.overview) md += `## Overview\n${content.overview}\n\n`;
    if (content.objectives) md += `## Objectives\n${content.objectives}\n\n`;
    if (content.personas) md += `## User Personas\n${content.personas}\n\n`;
    if (content.userJourneys) md += `## User Journeys\n${content.userJourneys}\n\n`;
    if (content.functionalRequirements) md += `## Functional Requirements\n${content.functionalRequirements}\n\n`;
    if (content.nonFunctionalRequirements) md += `## Non-Functional Requirements\n${content.nonFunctionalRequirements}\n\n`;
    if (content.assumptions) md += `## Assumptions\n${content.assumptions}\n\n`;
    if (content.risks) md += `## Risks\n${content.risks}\n\n`;
    if (content.outOfScope) md += `## Out of Scope\n${content.outOfScope}\n\n`;
    if (content.successMetrics) md += `## Success Metrics\n${content.successMetrics}\n\n`;
  }

  if (options.includeArtifacts && artifacts?.length) {
    md += `---\n\n# Delivery Artifacts\n\n`;

    const epics = artifacts.filter(a => a.type === "epic");
    const stories = artifacts.filter(a => a.type === "user_story");
    const tests = artifacts.filter(a => a.type === "test_case");

    if (epics.length) {
      md += `## Epics\n\n`;
      epics.forEach((e, i) => {
        md += `### ${i + 1}. ${e.title}\n${e.description || ""}\n\n`;
      });
    }

    if (stories.length) {
      md += `## User Stories\n\n`;
      stories.forEach((s, i) => {
        md += `### ${i + 1}. ${s.title}\n`;
        md += `${s.description || ""}\n\n`;
        const content = s.content as any;
        if (content?.acceptanceCriteria?.length) {
          md += `**Acceptance Criteria:**\n`;
          content.acceptanceCriteria.forEach((ac: string) => md += `- ${ac}\n`);
          md += "\n";
        }
        if (content?.storyPoints) {
          md += `**Story Points:** ${content.storyPoints}\n\n`;
        }
      });
    }

    if (tests.length) {
      md += `## Test Cases\n\n`;
      tests.forEach((t, i) => {
        md += `### ${i + 1}. ${t.title}\n`;
        md += `${t.description || ""}\n\n`;
        const content = t.content as any;
        if (content?.testSteps?.length) {
          md += `**Steps:**\n`;
          content.testSteps.forEach((step: string, j: number) => md += `${j + 1}. ${step}\n`);
          md += "\n";
        }
        if (content?.expectedResult) {
          md += `**Expected Result:** ${content.expectedResult}\n\n`;
        }
      });
    }
  }

  if (options.includeEstimates && estimates?.length) {
    md += `---\n\n# Estimates\n\n`;
    md += `| Feature | Hours | Rate | Cost | Notes |\n`;
    md += `|---------|-------|------|------|-------|\n`;
    
    let totalHours = 0;
    let totalCost = 0;
    
    estimates.forEach(e => {
      const cost = e.effort_hours * e.hourly_rate;
      totalHours += e.effort_hours;
      totalCost += cost;
      md += `| ${e.feature_name} | ${e.effort_hours} | $${e.hourly_rate} | $${cost} | ${e.notes || ""} |\n`;
    });
    
    md += `| **Total** | **${totalHours}** | - | **$${totalCost}** | |\n`;
  }

  return md;
}

function generateCSV(artifacts: any[]): string {
  const headers = ["Type", "Title", "Description", "Priority", "Story Points", "Acceptance Criteria"];
  const rows = artifacts.map(a => {
    const content = a.content as any;
    return [
      a.type,
      `"${(a.title || "").replace(/"/g, '""')}"`,
      `"${(a.description || "").replace(/"/g, '""')}"`,
      content?.priority || "",
      content?.storyPoints || "",
      `"${(content?.acceptanceCriteria || []).join("; ").replace(/"/g, '""')}"`,
    ].join(",");
  });

  return [headers.join(","), ...rows].join("\n");
}

function generateJiraCSV(artifacts: any[]): string {
  // Jira-compatible CSV format
  const headers = ["Summary", "Description", "Issue Type", "Priority", "Story Points", "Acceptance Criteria"];
  const rows = artifacts.map(a => {
    const content = a.content as any;
    const issueType = a.type === "epic" ? "Epic" : a.type === "user_story" ? "Story" : "Task";
    const priority = content?.priority === "high" ? "High" : content?.priority === "low" ? "Low" : "Medium";
    
    return [
      `"${(a.title || "").replace(/"/g, '""')}"`,
      `"${(a.description || "").replace(/"/g, '""')}"`,
      issueType,
      priority,
      content?.storyPoints || "",
      `"${(content?.acceptanceCriteria || []).join("\n").replace(/"/g, '""')}"`,
    ].join(",");
  });

  return [headers.join(","), ...rows].join("\n");
}
