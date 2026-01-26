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

    const { projectId, artifactTypes = ["epic", "user_story", "test_case"] } = await req.json();
    if (!projectId) {
      return new Response(JSON.stringify({ error: "projectId required" }), { 
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } 
      });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    console.log(`[Artifacts] Generating for project ${projectId}: ${artifactTypes.join(', ')}`);

    // Get project and PRD
    const { data: project } = await supabase
      .from("projects")
      .select("name, description, problem_statement")
      .eq("id", projectId)
      .is("deleted_at", null)
      .single();

    const { data: prd } = await supabase
      .from("prds")
      .select("content")
      .eq("project_id", projectId)
      .eq("is_current", true)
      .is("deleted_at", null)
      .maybeSingle();

    const prdContent = prd?.content as any;
    const context = `PROJECT: ${project?.name}
DESCRIPTION: ${project?.description || "N/A"}
PROBLEM STATEMENT: ${project?.problem_statement || "N/A"}

PRD CONTENT:
Overview: ${prdContent?.overview || "Not generated"}
Objectives: ${prdContent?.objectives || "Not specified"}
Functional Requirements: ${prdContent?.functionalRequirements || "Not specified"}
User Journeys: ${prdContent?.userJourneys || "Not specified"}
`;

    const prompt = `Generate delivery artifacts for "${project?.name}".

${context}

Generate the following based on the PRD:

1. EPICS (3-5 total):
   - High-level feature groupings
   - Clear business value
   - Priority: high/medium/low

2. USER STORIES (8-12 total):
   - Format: "As a [persona], I want [goal] so that [benefit]"
   - Detailed acceptance criteria (Given/When/Then format)
   - Edge cases to consider
   - Story points estimate (1, 2, 3, 5, 8, 13)
   - Link to parent epic conceptually

3. TEST CASES (5-8 total):
   - Clear test scenario title
   - Preconditions
   - Step-by-step test procedure
   - Expected results
   - Test type: functional/integration/e2e

Ensure comprehensive coverage of the PRD requirements.`;

    const response = await fetch(AI_CONFIG.gateway, {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: AI_CONFIG.model,
        messages: [
          { 
            role: "system", 
            content: "You are an Agile expert creating well-structured delivery artifacts. Follow industry best practices for user stories, acceptance criteria, and test case design." 
          },
          { role: "user", content: prompt }
        ],
        tools: [{
          type: "function",
          function: {
            name: "generate_artifacts",
            description: "Generate structured delivery artifacts",
            parameters: {
              type: "object",
              properties: {
                artifacts: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      type: { type: "string", enum: ["epic", "user_story", "test_case"] },
                      title: { type: "string" },
                      description: { type: "string" },
                      content: {
                        type: "object",
                        properties: {
                          priority: { type: "string", enum: ["high", "medium", "low"] },
                          businessValue: { type: "string" },
                          acceptanceCriteria: { type: "array", items: { type: "string" } },
                          edgeCases: { type: "array", items: { type: "string" } },
                          storyPoints: { type: "number" },
                          preconditions: { type: "array", items: { type: "string" } },
                          testSteps: { type: "array", items: { type: "string" } },
                          expectedResult: { type: "string" },
                          testType: { type: "string", enum: ["functional", "integration", "e2e"] }
                        }
                      }
                    },
                    required: ["type", "title", "description", "content"]
                  }
                }
              },
              required: ["artifacts"]
            }
          }
        }],
        tool_choice: { type: "function", function: { name: "generate_artifacts" } },
        temperature: 0.5,
        max_tokens: 8192,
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
    let parsed: { artifacts: any[] };
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    
    if (toolCall) {
      parsed = JSON.parse(toolCall.function.arguments);
    } else {
      const content = data.choices?.[0]?.message?.content || '{"artifacts":[]}';
      parsed = JSON.parse(content);
    }

    // Filter by requested types
    const filteredArtifacts = parsed.artifacts.filter(a => artifactTypes.includes(a.type));

    // Delete existing artifacts (optional - could version instead)
    await supabase
      .from("artifacts")
      .update({ deleted_at: new Date().toISOString() })
      .eq("project_id", projectId);

    // Insert new artifacts
    const artifactsToInsert = filteredArtifacts.map((a, i) => ({
      project_id: projectId,
      type: a.type,
      title: a.title,
      description: a.description,
      content: a.content,
      display_order: i,
      version: 1,
    }));

    const { data: insertedArtifacts, error: insertError } = await supabase
      .from("artifacts")
      .insert(artifactsToInsert)
      .select();

    if (insertError) throw insertError;

    const tokenUsage = data.usage;
    const summary = {
      epics: filteredArtifacts.filter(a => a.type === 'epic').length,
      stories: filteredArtifacts.filter(a => a.type === 'user_story').length,
      testCases: filteredArtifacts.filter(a => a.type === 'test_case').length,
    };

    console.log(`[Artifacts] Generated: ${summary.epics} epics, ${summary.stories} stories, ${summary.testCases} tests. Tokens: ${tokenUsage?.total_tokens || 'unknown'}`);

    return new Response(JSON.stringify({ 
      artifacts: insertedArtifacts,
      summary,
      tokenUsage,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    console.error("[Artifacts] Error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
