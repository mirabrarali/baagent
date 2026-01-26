import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const AI_CONFIG = {
  gateway: "https://ai.gateway.lovable.dev/v1/chat/completions",
  model: "google/gemini-3-flash-preview",
  maxRetries: 3,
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

    const { projectId } = await req.json();
    if (!projectId) {
      return new Response(JSON.stringify({ error: "projectId required" }), { 
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } 
      });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    console.log(`[PRD] Starting generation for project ${projectId}`);

    // Get project details
    const { data: project, error: projError } = await supabase
      .from("projects")
      .select("*")
      .eq("id", projectId)
      .is("deleted_at", null)
      .single();

    if (projError) throw projError;

    // Get documents
    const { data: documents } = await supabase
      .from("documents")
      .select("file_name, extracted_text")
      .eq("project_id", projectId)
      .is("deleted_at", null);

    // Get validated answers
    const { data: answers } = await supabase
      .from("project_answers")
      .select(`
        answer,
        ai_generated_answer,
        confidence,
        citations,
        question:questions(question_text, category_id)
      `)
      .eq("project_id", projectId);

    // Build comprehensive context
    const context = buildPRDContext(project, documents || [], answers || []);

    const prompt = `Generate a comprehensive Product Requirements Document for "${project.name}".

PROJECT CONTEXT:
${context}

Create a detailed PRD with these sections:

1. OVERVIEW: Executive summary (2-3 paragraphs covering purpose, value proposition, target audience)

2. OBJECTIVES: Clear, measurable goals with SMART criteria and success metrics

3. PERSONAS: Detailed user personas including:
   - Demographics, goals, pain points, behaviors
   - Use cases and scenarios

4. USER_JOURNEYS: Key user flows with:
   - Entry points, steps, decision points, exit points
   - Happy paths and error cases

5. FUNCTIONAL_REQUIREMENTS: Prioritized features with:
   - MoSCoW prioritization (Must/Should/Could/Won't)
   - Detailed feature descriptions

6. NON_FUNCTIONAL_REQUIREMENTS:
   - Performance (response times, throughput)
   - Security (authentication, data protection)
   - Scalability (user capacity, data volume)
   - Accessibility, reliability, maintainability

7. ASSUMPTIONS: Clearly documented assumptions with rationale

8. RISKS: Risk register with:
   - Risk description, likelihood, impact, mitigation strategy

9. OUT_OF_SCOPE: Explicitly excluded items with reasons

10. SUCCESS_METRICS: KPIs with:
    - Metric definition, target value, measurement method

Highlight assumptions prominently and link to source citations where available.`;

    const response = await fetch(AI_CONFIG.gateway, {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: AI_CONFIG.model,
        messages: [
          { 
            role: "system", 
            content: "You are an expert Product Manager creating comprehensive, actionable PRDs. Use markdown formatting within each section. Be specific and data-driven." 
          },
          { role: "user", content: prompt }
        ],
        tools: [{
          type: "function",
          function: {
            name: "generate_prd",
            description: "Generate a structured PRD document",
            parameters: {
              type: "object",
              properties: {
                overview: { type: "string", description: "Executive summary" },
                objectives: { type: "string", description: "Goals and objectives" },
                personas: { type: "string", description: "User personas" },
                userJourneys: { type: "string", description: "User flows and journeys" },
                functionalRequirements: { type: "string", description: "Feature requirements" },
                nonFunctionalRequirements: { type: "string", description: "NFRs" },
                assumptions: { type: "string", description: "Documented assumptions" },
                risks: { type: "string", description: "Risk register" },
                outOfScope: { type: "string", description: "Exclusions" },
                successMetrics: { type: "string", description: "KPIs and metrics" }
              },
              required: ["overview", "objectives", "personas", "userJourneys", 
                        "functionalRequirements", "nonFunctionalRequirements",
                        "assumptions", "risks", "outOfScope", "successMetrics"]
            }
          }
        }],
        tool_choice: { type: "function", function: { name: "generate_prd" } },
        temperature: 0.4,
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
    let prdContent: any;
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    
    if (toolCall) {
      prdContent = JSON.parse(toolCall.function.arguments);
    } else {
      const content = data.choices?.[0]?.message?.content || "{}";
      prdContent = JSON.parse(content);
    }

    // Get current version number
    const { data: existingPRDs } = await supabase
      .from("prds")
      .select("version")
      .eq("project_id", projectId)
      .order("version", { ascending: false })
      .limit(1);

    const nextVersion = (existingPRDs?.[0]?.version || 0) + 1;

    // Mark old PRDs as not current
    await supabase
      .from("prds")
      .update({ is_current: false })
      .eq("project_id", projectId);

    // Insert new PRD
    const { data: newPRD, error: insertError } = await supabase
      .from("prds")
      .insert({
        project_id: projectId,
        version: nextVersion,
        content: prdContent,
        is_current: true,
      })
      .select()
      .single();

    if (insertError) throw insertError;

    const tokenUsage = data.usage;
    console.log(`[PRD] Generated v${nextVersion}. Tokens: ${tokenUsage?.total_tokens || 'unknown'}`);

    return new Response(JSON.stringify({ 
      prd: prdContent,
      prdId: newPRD.id,
      version: nextVersion,
      tokenUsage,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    console.error("[PRD] Error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

function buildPRDContext(project: any, documents: any[], answers: any[]): string {
  let context = `PROJECT: ${project?.name}
DOMAIN: ${project?.domain || "Not specified"}
DESCRIPTION: ${project?.description || "No description"}
PROBLEM STATEMENT: ${project?.problem_statement || "Not provided"}
TARGET USERS: ${project?.target_users || "Not specified"}
CONSTRAINTS: ${project?.constraints || "None"}
TIMELINE: ${project?.timeline_goal || "Not specified"}

`;

  if (documents?.length) {
    context += `SOURCE DOCUMENTS:\n`;
    documents.forEach(d => {
      context += `[${d.file_name}]:\n${d.extracted_text?.substring(0, 4000) || "No content"}\n\n`;
    });
  }

  if (answers?.length) {
    context += `VALIDATED ANSWERS:\n`;
    
    // Group by confidence
    const highConfidence = answers.filter(a => a.confidence === 'high');
    const mediumConfidence = answers.filter(a => a.confidence === 'medium');
    const lowConfidence = answers.filter(a => a.confidence === 'low');

    if (highConfidence.length) {
      context += `\n[High Confidence]\n`;
      highConfidence.forEach(a => {
        const q = a.question as any;
        context += `Q: ${q?.question_text}\nA: ${a.answer || a.ai_generated_answer}\n`;
        if (a.citations?.length) {
          context += `Citations: ${a.citations.join(', ')}\n`;
        }
        context += '\n';
      });
    }

    if (mediumConfidence.length) {
      context += `\n[Medium Confidence - Verify]\n`;
      mediumConfidence.forEach(a => {
        const q = a.question as any;
        context += `Q: ${q?.question_text}\nA: ${a.answer || a.ai_generated_answer}\n\n`;
      });
    }

    if (lowConfidence.length) {
      context += `\n[Low Confidence - Assumptions]\n`;
      lowConfidence.forEach(a => {
        const q = a.question as any;
        context += `Q: ${q?.question_text}\nA: ${a.answer || a.ai_generated_answer}\n\n`;
      });
    }
  }

  return context;
}
