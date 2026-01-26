import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const AI_CONFIG = {
  gateway: "https://ai.gateway.lovable.dev/v1/chat/completions",
  model: "google/gemini-3-flash-preview",
  topK: 8,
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

    const { messages, projectId, stream = false } = await req.json();
    
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    // Build RAG context if projectId provided
    let ragContext = "";
    
    if (projectId) {
      console.log(`[Chat] Building RAG context for project ${projectId}`);
      
      // Get project
      const { data: project } = await supabase
        .from("projects")
        .select("*")
        .eq("id", projectId)
        .is("deleted_at", null)
        .single();

      // Get documents
      const { data: documents } = await supabase
        .from("documents")
        .select("id, file_name, extracted_text")
        .eq("project_id", projectId)
        .is("deleted_at", null);

      // Get knowledge chunks (for more granular context)
      const documentIds = documents?.map(d => d.id) || [];
      let chunks: any[] = [];
      
      if (documentIds.length > 0) {
        const { data: chunkData } = await supabase
          .from("knowledge_chunks")
          .select("chunk_text, document_id")
          .in("document_id", documentIds)
          .limit(AI_CONFIG.topK);
        
        chunks = chunkData || [];
      }

      // Get current PRD
      const { data: prd } = await supabase
        .from("prds")
        .select("content, version")
        .eq("project_id", projectId)
        .eq("is_current", true)
        .is("deleted_at", null)
        .maybeSingle();

      // Get artifacts
      const { data: artifacts } = await supabase
        .from("artifacts")
        .select("type, title, description")
        .eq("project_id", projectId)
        .is("deleted_at", null);

      ragContext = buildRAGContext(project, documents || [], chunks, prd, artifacts || []);
    }

    const systemPrompt = `You are an AI PRD assistant helping with product requirements and delivery planning.

${ragContext ? `PROJECT CONTEXT:
${ragContext}

Use this context to provide accurate, specific answers about the project.` : "Help users with general PRD and product management questions."}

Guidelines:
- Be concise but thorough
- Use markdown formatting for readability
- Cite sources when referencing project documents
- Suggest improvements and identify gaps
- Ask clarifying questions when needed`;

    const aiMessages = [
      { role: "system", content: systemPrompt },
      ...messages,
    ];

    if (stream) {
      // Streaming response
      const response = await fetch(AI_CONFIG.gateway, {
        method: "POST",
        headers: { 
          Authorization: `Bearer ${LOVABLE_API_KEY}`, 
          "Content-Type": "application/json" 
        },
        body: JSON.stringify({
          model: AI_CONFIG.model,
          messages: aiMessages,
          stream: true,
          temperature: 0.6,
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

      return new Response(response.body, {
        headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
      });
    } else {
      // Non-streaming response
      const response = await fetch(AI_CONFIG.gateway, {
        method: "POST",
        headers: { 
          Authorization: `Bearer ${LOVABLE_API_KEY}`, 
          "Content-Type": "application/json" 
        },
        body: JSON.stringify({
          model: AI_CONFIG.model,
          messages: aiMessages,
          stream: false,
          temperature: 0.6,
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
      const content = data.choices?.[0]?.message?.content || "I couldn't generate a response.";
      const tokenUsage = data.usage;

      console.log(`[Chat] Response generated. Tokens: ${tokenUsage?.total_tokens || 'unknown'}`);

      return new Response(JSON.stringify({ 
        content,
        tokenUsage,
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
  } catch (error: unknown) {
    console.error("[Chat] Error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

function buildRAGContext(
  project: any, 
  documents: any[], 
  chunks: any[], 
  prd: any, 
  artifacts: any[]
): string {
  let context = `PROJECT: ${project?.name || "Unknown"}
Domain: ${project?.domain || "N/A"}
Description: ${project?.description || "No description"}
Problem: ${project?.problem_statement || "Not defined"}
Target Users: ${project?.target_users || "Not specified"}
Constraints: ${project?.constraints || "None"}
Timeline: ${project?.timeline_goal || "Not set"}

`;

  if (documents?.length) {
    context += `DOCUMENTS (${documents.length}):\n`;
    documents.forEach(d => {
      const preview = d.extracted_text?.substring(0, 500) || "No content";
      context += `• ${d.file_name}: ${preview}...\n`;
    });
    context += '\n';
  }

  if (chunks?.length) {
    context += `KNOWLEDGE SNIPPETS:\n`;
    chunks.forEach((c, i) => {
      context += `[${i + 1}] ${c.chunk_text?.substring(0, 300)}...\n`;
    });
    context += '\n';
  }

  if (prd?.content) {
    const prdContent = prd.content as any;
    context += `CURRENT PRD (v${prd.version}):\n`;
    context += `Overview: ${prdContent.overview?.substring(0, 500) || "N/A"}...\n`;
    context += `Objectives: ${prdContent.objectives?.substring(0, 300) || "N/A"}...\n`;
    context += '\n';
  }

  if (artifacts?.length) {
    const epics = artifacts.filter(a => a.type === 'epic');
    const stories = artifacts.filter(a => a.type === 'user_story');
    const tests = artifacts.filter(a => a.type === 'test_case');
    
    context += `DELIVERY ARTIFACTS:\n`;
    context += `• Epics (${epics.length}): ${epics.map(e => e.title).join(', ')}\n`;
    context += `• User Stories (${stories.length}): ${stories.slice(0, 5).map(s => s.title).join(', ')}${stories.length > 5 ? '...' : ''}\n`;
    context += `• Test Cases (${tests.length})\n`;
  }

  return context;
}
