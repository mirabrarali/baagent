import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const AI_CONFIG = {
  gateway: "https://ai.gateway.lovable.dev/v1/chat/completions",
  model: "google/gemini-3-flash-preview",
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

    const { projectId, hourlyRate = 100, teamSize = 2 } = await req.json();
    if (!projectId) {
      return new Response(JSON.stringify({ error: "projectId required" }), { 
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } 
      });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    console.log(`[Estimates] Generating for project ${projectId}`);

    // Get project and artifacts
    const { data: project } = await supabase
      .from("projects")
      .select("name, description, constraints, timeline_goal")
      .eq("id", projectId)
      .is("deleted_at", null)
      .single();

    const { data: artifacts } = await supabase
      .from("artifacts")
      .select("*")
      .eq("project_id", projectId)
      .is("deleted_at", null)
      .order("type")
      .order("display_order");

    // Get PRD for context
    const { data: prd } = await supabase
      .from("prds")
      .select("content")
      .eq("project_id", projectId)
      .eq("is_current", true)
      .is("deleted_at", null)
      .maybeSingle();

    const artifactsSummary = artifacts?.map(a => ({
      type: a.type,
      title: a.title,
      description: a.description,
      content: a.content,
    })) || [];

    const prdContent = prd?.content as any;

    const prompt = `Estimate development effort for this project.

PROJECT: ${project?.name}
DESCRIPTION: ${project?.description || "N/A"}
CONSTRAINTS: ${project?.constraints || "None"}
TIMELINE GOAL: ${project?.timeline_goal || "Not specified"}

NON-FUNCTIONAL REQUIREMENTS:
${prdContent?.nonFunctionalRequirements || "Not specified"}

ARTIFACTS TO ESTIMATE:
${JSON.stringify(artifactsSummary, null, 2)}

Provide realistic estimates including:
- Design time
- Development time
- Testing time
- Integration time
- Buffer for unknowns

Consider complexity factors:
- Technical complexity
- Integration requirements
- Dependencies
- Risk factors`;

    const response = await fetch(AI_CONFIG.gateway, {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: AI_CONFIG.model,
        messages: [
          { 
            role: "system", 
            content: "You are a software estimation expert. Provide realistic, well-reasoned effort estimates based on industry standards and complexity analysis." 
          },
          { role: "user", content: prompt }
        ],
        tools: [{
          type: "function",
          function: {
            name: "submit_estimates",
            description: "Submit effort estimates",
            parameters: {
              type: "object",
              properties: {
                estimates: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      featureName: { type: "string" },
                      effortHours: { type: "number" },
                      complexity: { type: "string", enum: ["low", "medium", "high"] },
                      breakdown: {
                        type: "object",
                        properties: {
                          design: { type: "number" },
                          development: { type: "number" },
                          testing: { type: "number" },
                          integration: { type: "number" }
                        }
                      },
                      risks: { type: "array", items: { type: "string" } },
                      notes: { type: "string" }
                    },
                    required: ["featureName", "effortHours", "complexity"]
                  }
                },
                totalHours: { type: "number" },
                confidenceLevel: { type: "string", enum: ["high", "medium", "low"] },
                assumptions: { type: "array", items: { type: "string" } },
                recommendations: { type: "array", items: { type: "string" } }
              },
              required: ["estimates", "totalHours", "confidenceLevel"]
            }
          }
        }],
        tool_choice: { type: "function", function: { name: "submit_estimates" } },
        temperature: 0.3,
      }),
    });

    if (!response.ok) {
      const status = response.status;
      if (status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded" }), { status: 429, headers: corsHeaders });
      }
      if (status === 402) {
        return new Response(JSON.stringify({ error: "Usage limit reached" }), { status: 402, headers: corsHeaders });
      }
      throw new Error(`AI error: ${status}`);
    }

    const data = await response.json();
    
    // Parse structured response
    let parsed: any;
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    
    if (toolCall) {
      parsed = JSON.parse(toolCall.function.arguments);
    } else {
      parsed = { estimates: [], totalHours: 0, confidenceLevel: "low" };
    }

    // Clear existing estimates
    await supabase
      .from("estimates")
      .update({ deleted_at: new Date().toISOString() })
      .eq("project_id", projectId);

    // Save new estimates
    for (const est of parsed.estimates || []) {
      await supabase.from("estimates").insert({
        project_id: projectId,
        feature_name: est.featureName,
        effort_hours: est.effortHours,
        hourly_rate: hourlyRate,
        notes: `${est.complexity} complexity. ${est.notes || ''}`.trim(),
      });
    }

    // Calculate timeline
    const totalHours = parsed.totalHours || 0;
    const weeksNeeded = Math.ceil(totalHours / (40 * teamSize));
    const totalCost = totalHours * hourlyRate;

    const tokenUsage = data.usage;
    console.log(`[Estimates] Generated ${parsed.estimates?.length || 0} estimates. Total: ${totalHours}h. Tokens: ${tokenUsage?.total_tokens || 'unknown'}`);

    return new Response(JSON.stringify({ 
      estimates: parsed.estimates,
      summary: {
        totalHours,
        totalCost,
        weeksNeeded,
        teamSize,
        hourlyRate,
      },
      confidenceLevel: parsed.confidenceLevel,
      assumptions: parsed.assumptions,
      recommendations: parsed.recommendations,
      tokenUsage,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    console.error("[Estimates] Error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
