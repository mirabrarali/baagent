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

    const { projectId, hourlyRate = 100 } = await req.json();
    if (!projectId) {
      return new Response(JSON.stringify({ error: "projectId required" }), { 
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } 
      });
    }

    // Get artifacts for estimation
    const { data: artifacts, error: artError } = await supabase
      .from("artifacts")
      .select("*")
      .eq("project_id", projectId);

    if (artError) throw artError;

    // Get project for context
    const { data: project } = await supabase
      .from("projects")
      .select("name, description, constraints")
      .eq("id", projectId)
      .single();

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    const artifactsSummary = artifacts?.map(a => ({
      type: a.type,
      title: a.title,
      description: a.description,
      content: a.content,
    })) || [];

    const prompt = `Estimate development effort for this project based on the artifacts.

Project: ${project?.name || "Unknown"}
Description: ${project?.description || "Not provided"}
Constraints: ${project?.constraints || "None"}

Artifacts to estimate:
${JSON.stringify(artifactsSummary, null, 2)}

For each user story or epic, provide:
1. Feature name
2. Effort in hours (be realistic, include design, development, testing)
3. Brief notes on complexity

Return JSON:
{
  "estimates": [
    {"featureName": "Feature 1", "effortHours": 16, "notes": "Medium complexity, requires API integration"},
    {"featureName": "Feature 2", "effortHours": 8, "notes": "Simple CRUD operations"}
  ],
  "totalHours": 24,
  "summary": "Overall project estimate summary"
}`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [{ role: "user", content: prompt }],
        response_format: { type: "json_object" },
      }),
    });

    if (!response.ok) throw new Error(`AI error: ${response.status}`);

    const data = await response.json();
    const parsed = JSON.parse(data.choices?.[0]?.message?.content || '{"estimates":[],"totalHours":0}');

    // Save estimates to database
    for (const est of parsed.estimates || []) {
      await supabase.from("estimates").insert({
        project_id: projectId,
        feature_name: est.featureName,
        effort_hours: est.effortHours,
        hourly_rate: hourlyRate,
        notes: est.notes,
      });
    }

    const totalCost = (parsed.totalHours || 0) * hourlyRate;

    console.log(`Generated ${parsed.estimates?.length || 0} estimates for project ${projectId}`);

    return new Response(JSON.stringify({ 
      estimates: parsed.estimates,
      totalHours: parsed.totalHours,
      totalCost,
      summary: parsed.summary,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    console.error("Estimate error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
