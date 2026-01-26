import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const AI_CONFIG = {
  gateway: "https://ai.gateway.lovable.dev/v1/chat/completions",
  model: "google/gemini-3-flash-preview",
  topK: 5,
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

    const { projectId, questionIds } = await req.json();
    if (!projectId) {
      return new Response(JSON.stringify({ error: "projectId required" }), { 
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } 
      });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    console.log(`[AutoFill] Starting for project ${projectId}`);

    // Step 1: Get project details
    const { data: project, error: projError } = await supabase
      .from("projects")
      .select("*")
      .eq("id", projectId)
      .is("deleted_at", null)
      .single();

    if (projError) throw projError;

    // Step 2: Get documents and their extracted text
    const { data: documents } = await supabase
      .from("documents")
      .select("id, file_name, extracted_text")
      .eq("project_id", projectId)
      .is("deleted_at", null);

    // Step 3: Get knowledge chunks for RAG
    const documentIds = documents?.map(d => d.id) || [];
    let chunks: any[] = [];
    
    if (documentIds.length > 0) {
      const { data: chunkData } = await supabase
        .from("knowledge_chunks")
        .select("chunk_text, document_id, chunk_index")
        .in("document_id", documentIds)
        .order("chunk_index")
        .limit(AI_CONFIG.topK * 3);
      
      chunks = chunkData || [];
    }

    // Step 4: Get questions to answer
    let questionsQuery = supabase
      .from("questions")
      .select("id, question_text, category_id, description")
      .order("display_order");

    if (questionIds?.length) {
      questionsQuery = questionsQuery.in("id", questionIds);
    }

    const { data: questions, error: qError } = await questionsQuery;
    if (qError) throw qError;

    // Step 5: Build comprehensive context
    const context = buildContext(project, documents || [], chunks);

    // Step 6: Call AI with tool calling for structured output
    const prompt = `Based on this project context, answer the following questions for a PRD.

PROJECT CONTEXT:
${context}

QUESTIONS TO ANSWER:
${questions?.map((q, i) => `${i + 1}. ${q.question_text}`).join('\n')}

For each question, provide:
1. A clear, specific answer based on available information
2. Citations from source documents when applicable
3. Confidence level: high (explicit info), medium (inferred), low (assumption)
4. Any assumptions made`;

    const response = await fetch(AI_CONFIG.gateway, {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: AI_CONFIG.model,
        messages: [
          { 
            role: "system", 
            content: "You are a PRD assistant. Answer questions with specificity, cite sources, and indicate confidence levels." 
          },
          { role: "user", content: prompt }
        ],
        tools: [{
          type: "function",
          function: {
            name: "submit_answers",
            description: "Submit answers to the PRD questions",
            parameters: {
              type: "object",
              properties: {
                answers: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      questionIndex: { type: "number" },
                      answer: { type: "string" },
                      confidence: { type: "string", enum: ["high", "medium", "low"] },
                      citations: { type: "array", items: { type: "string" } },
                      assumptions: { type: "array", items: { type: "string" } }
                    },
                    required: ["questionIndex", "answer", "confidence"]
                  }
                }
              },
              required: ["answers"]
            }
          }
        }],
        tool_choice: { type: "function", function: { name: "submit_answers" } },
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
    
    // Parse tool call response
    let parsed: { answers: any[] };
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    
    if (toolCall) {
      parsed = JSON.parse(toolCall.function.arguments);
    } else {
      // Fallback: try to parse from content
      const content = data.choices?.[0]?.message?.content || '{"answers":[]}';
      parsed = JSON.parse(content);
    }

    // Step 7: Upsert answers to database
    const upsertResults = [];
    
    for (const ans of parsed.answers || []) {
      const question = questions?.[ans.questionIndex];
      if (!question) continue;

      const { data: existing } = await supabase
        .from("project_answers")
        .select("id")
        .eq("project_id", projectId)
        .eq("question_id", question.id)
        .maybeSingle();

      const answerData = {
        project_id: projectId,
        question_id: question.id,
        ai_generated_answer: ans.answer,
        confidence: ans.confidence as "high" | "medium" | "low",
        citations: ans.citations || [],
      };

      if (existing) {
        await supabase
          .from("project_answers")
          .update(answerData)
          .eq("id", existing.id);
      } else {
        await supabase
          .from("project_answers")
          .insert(answerData);
      }

      upsertResults.push({
        questionId: question.id,
        confidence: ans.confidence,
        hasCitations: (ans.citations?.length || 0) > 0,
      });
    }

    const tokenUsage = data.usage;
    console.log(`[AutoFill] Complete. ${upsertResults.length} answers. Tokens: ${tokenUsage?.total_tokens || 'unknown'}`);

    return new Response(JSON.stringify({ 
      success: true, 
      answersGenerated: upsertResults.length,
      results: upsertResults,
      tokenUsage,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    console.error("[AutoFill] Error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

function buildContext(project: any, documents: any[], chunks: any[]): string {
  let context = `PROJECT: ${project?.name || "Unnamed"}
DOMAIN: ${project?.domain || "Not specified"}
DESCRIPTION: ${project?.description || "No description"}
PROBLEM STATEMENT: ${project?.problem_statement || "Not provided"}
TARGET USERS: ${project?.target_users || "Not specified"}
CONSTRAINTS: ${project?.constraints || "None"}
TIMELINE: ${project?.timeline_goal || "Not specified"}

`;

  if (documents?.length) {
    context += `DOCUMENT SUMMARIES:\n`;
    documents.forEach(d => {
      context += `[${d.file_name}]:\n${d.extracted_text?.substring(0, 2000) || "No content"}\n\n`;
    });
  }

  if (chunks?.length) {
    context += `RELEVANT KNOWLEDGE CHUNKS:\n`;
    chunks.slice(0, 10).forEach((c, i) => {
      context += `[Chunk ${i + 1}]: ${c.chunk_text?.substring(0, 500)}\n`;
    });
  }

  return context;
}
