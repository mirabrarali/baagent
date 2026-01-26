import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const AI_CONFIG = {
  gateway: "https://ai.gateway.lovable.dev/v1/chat/completions",
  model: "google/gemini-2.5-flash",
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

    const { projectId, prdContent, storyType = "combined" } = await req.json();
    
    if (!projectId) {
      return new Response(JSON.stringify({ error: "projectId required" }), { 
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } 
      });
    }

    if (!prdContent) {
      return new Response(JSON.stringify({ error: "prdContent required" }), { 
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } 
      });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    console.log(`[GenerateStories] Processing PRD for project ${projectId}, storyType: ${storyType}`);

    // Get project info
    const { data: project } = await supabase
      .from("projects")
      .select("name, description")
      .eq("id", projectId)
      .is("deleted_at", null)
      .single();

    // Build prompt based on story type preference
    let storyTypeInstruction = "";
    if (storyType === "separate") {
      storyTypeInstruction = `
IMPORTANT: Create SEPARATE user stories for UI (Frontend) and Backend work:
- UI Stories: Focus on user interface, user experience, visual elements, client-side validation
- Backend Stories: Focus on API endpoints, database operations, server-side logic, data processing
- Clearly prefix titles with [UI] or [Backend] to distinguish them
- Each feature should have corresponding UI and Backend stories that work together`;
    } else {
      storyTypeInstruction = `
Create COMBINED user stories that include both UI and Backend work in a single story.
Each story should encompass the full-stack implementation of a feature.`;
    }

    const prompt = `Analyze this PRD document and generate comprehensive user stories with acceptance criteria.

PROJECT: ${project?.name || "Untitled Project"}
DESCRIPTION: ${project?.description || "No description provided"}

PRD DOCUMENT CONTENT:
${prdContent.substring(0, 30000)}

${storyTypeInstruction}

Generate the following:

1. EPICS (2-4 total):
   - High-level feature groupings based on the PRD
   - Clear business value and scope
   - Priority: high/medium/low

2. USER STORIES (6-15 total based on PRD complexity):
   - Format: "As a [user type], I want [feature] so that [benefit]"
   - Detailed acceptance criteria in Given/When/Then format
   - Edge cases and error scenarios
   - Story points estimate (1, 2, 3, 5, 8, 13)
   ${storyType === "separate" ? "- Clearly mark as [UI] or [Backend] in the title" : ""}

3. For each story, include:
   - Clear, testable acceptance criteria
   - Definition of done
   - Dependencies if any
   - Technical considerations

Focus on extracting real requirements from the PRD, not generic placeholder content.`;

    const response = await fetch(AI_CONFIG.gateway, {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: AI_CONFIG.model,
        messages: [
          { 
            role: "system", 
            content: "You are an expert Business Analyst and Agile coach. Extract requirements from PRD documents and create well-structured, testable user stories with comprehensive acceptance criteria. Focus on delivering value and ensuring stories are properly sized for agile sprints." 
          },
          { role: "user", content: prompt }
        ],
        tools: [{
          type: "function",
          function: {
            name: "generate_stories",
            description: "Generate structured user stories from PRD",
            parameters: {
              type: "object",
              properties: {
                epics: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      title: { type: "string" },
                      description: { type: "string" },
                      priority: { type: "string", enum: ["high", "medium", "low"] },
                      businessValue: { type: "string" }
                    },
                    required: ["title", "description", "priority"]
                  }
                },
                stories: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      title: { type: "string" },
                      description: { type: "string" },
                      epicTitle: { type: "string" },
                      storyType: { type: "string", enum: ["ui", "backend", "combined"] },
                      acceptanceCriteria: { 
                        type: "array", 
                        items: { type: "string" },
                        description: "Acceptance criteria in Given/When/Then format"
                      },
                      edgeCases: { 
                        type: "array", 
                        items: { type: "string" }
                      },
                      storyPoints: { type: "number" },
                      priority: { type: "string", enum: ["high", "medium", "low"] },
                      dependencies: {
                        type: "array",
                        items: { type: "string" }
                      }
                    },
                    required: ["title", "description", "acceptanceCriteria", "storyPoints"]
                  }
                }
              },
              required: ["epics", "stories"]
            }
          }
        }],
        tool_choice: { type: "function", function: { name: "generate_stories" } },
        temperature: 0.4,
        max_tokens: 16384,
      }),
    });

    if (!response.ok) {
      const status = response.status;
      console.error(`[GenerateStories] AI error: ${status}`);
      if (status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded. Please try again in a moment." }), { 
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } 
        });
      }
      if (status === 402) {
        return new Response(JSON.stringify({ error: "Usage limit reached" }), { 
          status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } 
        });
      }
      throw new Error(`AI error: ${status}`);
    }

    const data = await response.json();
    
    // Parse structured response
    let parsed: { epics: any[]; stories: any[] };
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    
    if (toolCall) {
      parsed = JSON.parse(toolCall.function.arguments);
    } else {
      // Fallback parsing from content
      const content = data.choices?.[0]?.message?.content || '{"epics":[],"stories":[]}';
      try {
        // Try to extract JSON from the content
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          parsed = JSON.parse(jsonMatch[0]);
        } else {
          parsed = { epics: [], stories: [] };
        }
      } catch {
        parsed = { epics: [], stories: [] };
      }
    }

    console.log(`[GenerateStories] Parsed ${parsed.epics?.length || 0} epics and ${parsed.stories?.length || 0} stories`);

    // Create a map of epic titles to their inserted IDs
    const epicMap = new Map<string, string>();

    // Insert epics first
    const epicsToInsert = (parsed.epics || []).map((epic, i) => ({
      project_id: projectId,
      type: "epic" as const,
      title: epic.title,
      description: epic.description,
      content: {
        priority: epic.priority,
        businessValue: epic.businessValue,
      },
      display_order: i,
      version: 1,
    }));

    if (epicsToInsert.length > 0) {
      const { data: insertedEpics, error: epicError } = await supabase
        .from("artifacts")
        .insert(epicsToInsert)
        .select();

      if (epicError) {
        console.error("[GenerateStories] Epic insert error:", epicError);
        throw epicError;
      }

      // Map epic titles to their IDs
      insertedEpics?.forEach((epic, i) => {
        const originalTitle = parsed.epics[i]?.title;
        if (originalTitle) {
          epicMap.set(originalTitle.toLowerCase(), epic.id);
        }
      });
    }

    // Insert stories with parent references
    const storiesToInsert = (parsed.stories || []).map((story, i) => {
      // Find parent epic
      let parentId = null;
      if (story.epicTitle) {
        parentId = epicMap.get(story.epicTitle.toLowerCase()) || null;
      }

      return {
        project_id: projectId,
        type: "user_story" as const,
        title: story.title,
        description: story.description,
        parent_id: parentId,
        content: {
          acceptanceCriteria: story.acceptanceCriteria || [],
          edgeCases: story.edgeCases || [],
          storyPoints: story.storyPoints,
          priority: story.priority,
          storyType: story.storyType || (storyType === "separate" ? undefined : "combined"),
          dependencies: story.dependencies || [],
        },
        display_order: i,
        version: 1,
      };
    });

    let insertedStories: any[] = [];
    if (storiesToInsert.length > 0) {
      const { data: stories, error: storyError } = await supabase
        .from("artifacts")
        .insert(storiesToInsert)
        .select();

      if (storyError) {
        console.error("[GenerateStories] Story insert error:", storyError);
        throw storyError;
      }
      insertedStories = stories || [];
    }

    const tokenUsage = data.usage;
    const summary = {
      epics: epicsToInsert.length,
      stories: insertedStories.length,
      storyType,
    };

    console.log(`[GenerateStories] Complete: ${summary.epics} epics, ${summary.stories} stories. Tokens: ${tokenUsage?.total_tokens || 'unknown'}`);

    return new Response(JSON.stringify({ 
      success: true,
      summary,
      tokenUsage,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    console.error("[GenerateStories] Error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
