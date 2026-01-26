// AI Configuration and Prompt Versioning
export const AI_CONFIG = {
  gateway: "https://ai.gateway.lovable.dev/v1/chat/completions",
  defaultModel: "google/gemini-3-flash-preview",
  models: {
    fast: "google/gemini-2.5-flash-lite",
    balanced: "google/gemini-3-flash-preview",
    powerful: "google/gemini-2.5-pro",
  },
  temperature: {
    creative: 0.8,
    balanced: 0.5,
    precise: 0.2,
    deterministic: 0.0,
  },
  chunkSize: 1000,
  chunkOverlap: 200,
  topK: 5,
  maxRetries: 3,
  retryDelay: 1000,
};

// Prompt Templates with Versioning
export const PROMPTS = {
  version: "1.0.0",
  
  ingestion: {
    version: "1.0.0",
    system: `You are a document analysis expert. Extract and summarize key information from documents for PRD generation.`,
    template: (content: string) => `Analyze this document and extract structured information:

DOCUMENT:
${content}

Extract:
1. Project goals and objectives
2. User requirements and personas
3. Technical requirements
4. Constraints and limitations
5. Success metrics
6. Key features mentioned
7. Risks and dependencies

Return a comprehensive summary organized by these categories.`,
  },

  autoFill: {
    version: "1.0.0",
    system: `You are a PRD assistant that answers questions based on project context. Always cite sources when possible. Be specific and actionable.`,
    template: (context: string, questions: string[]) => `Based on this project context, answer the following questions.

PROJECT CONTEXT:
${context}

QUESTIONS:
${questions.map((q, i) => `${i + 1}. ${q}`).join('\n')}

For each question:
1. Provide a clear, specific answer
2. Include citations from the source material [Source: document name]
3. Rate confidence: high (explicit info), medium (inferred), low (assumption)

Return JSON:
{
  "answers": [
    {
      "questionIndex": 0,
      "answer": "detailed answer",
      "confidence": "high|medium|low",
      "citations": ["source 1", "source 2"],
      "assumptions": ["any assumptions made"]
    }
  ]
}`,
  },

  prdGeneration: {
    version: "1.0.0",
    system: `You are an expert Product Manager who creates comprehensive, well-structured PRDs. Your PRDs are actionable, specific, and follow industry best practices.`,
    template: (projectName: string, context: string) => `Generate a comprehensive Product Requirements Document for "${projectName}".

PROJECT CONTEXT:
${context}

Create a PRD with these sections:

1. OVERVIEW: Executive summary (2-3 paragraphs)
2. OBJECTIVES: Clear, measurable goals with success criteria
3. PERSONAS: Detailed user personas with needs, pain points, goals
4. USER_JOURNEYS: Key user flows and scenarios
5. FUNCTIONAL_REQUIREMENTS: Prioritized feature list with details
6. NON_FUNCTIONAL_REQUIREMENTS: Performance, security, scalability
7. ASSUMPTIONS: List all assumptions made
8. RISKS: Risks with mitigation strategies
9. OUT_OF_SCOPE: Explicitly excluded items
10. SUCCESS_METRICS: KPIs and measurement approach

Return JSON:
{
  "overview": "...",
  "objectives": "...",
  "personas": "...",
  "userJourneys": "...",
  "functionalRequirements": "...",
  "nonFunctionalRequirements": "...",
  "assumptions": "...",
  "risks": "...",
  "outOfScope": "...",
  "successMetrics": "..."
}`,
  },

  artifactGeneration: {
    version: "1.0.0",
    system: `You are an Agile expert who creates well-structured epics, user stories, and test cases. Follow best practices for acceptance criteria and test design.`,
    template: (projectName: string, prdContext: string) => `Generate delivery artifacts for "${projectName}".

PRD CONTEXT:
${prdContext}

Generate:
1. EPICS (3-5): High-level feature groupings
2. USER STORIES (8-12): "As a [user], I want [goal] so that [benefit]"
3. TEST CASES (5-8): Comprehensive test scenarios

Return JSON:
{
  "artifacts": [
    {
      "type": "epic",
      "title": "Epic title",
      "description": "Detailed description",
      "content": {
        "priority": "high|medium|low",
        "businessValue": "description of value"
      }
    },
    {
      "type": "user_story",
      "title": "As a user, I want...",
      "description": "So that...",
      "content": {
        "acceptanceCriteria": ["Given...", "When...", "Then..."],
        "edgeCases": ["Edge case 1"],
        "priority": "high|medium|low",
        "storyPoints": 5
      }
    },
    {
      "type": "test_case",
      "title": "Test case title",
      "description": "What is being tested",
      "content": {
        "preconditions": ["Precondition 1"],
        "testSteps": ["Step 1", "Step 2"],
        "expectedResult": "Expected outcome",
        "testType": "functional|integration|e2e"
      }
    }
  ]
}`,
  },

  chat: {
    version: "1.0.0",
    system: `You are an AI PRD assistant. Help users understand requirements, suggest improvements, identify gaps, and answer questions about their project. Be concise but thorough. Use markdown formatting.`,
    ragTemplate: (context: string) => `Use this project context to inform your responses:

PROJECT CONTEXT:
${context}

Answer questions about the project, suggest improvements, and help identify gaps in requirements.`,
  },

  estimation: {
    version: "1.0.0",
    system: `You are a software estimation expert. Provide realistic effort estimates based on complexity, dependencies, and industry standards.`,
    template: (artifacts: string) => `Estimate development effort for these artifacts:

ARTIFACTS:
${artifacts}

For each feature, estimate:
1. Development hours (include design, coding, testing)
2. Complexity factors
3. Dependencies
4. Risks that might affect timeline

Return JSON:
{
  "estimates": [
    {
      "featureName": "Feature name",
      "effortHours": 16,
      "complexity": "low|medium|high",
      "notes": "Complexity factors and risks",
      "breakdown": {
        "design": 2,
        "development": 10,
        "testing": 4
      }
    }
  ],
  "totalHours": 120,
  "confidenceLevel": "high|medium|low",
  "recommendations": ["Recommendation 1"]
}`,
  },
};

// Utility Functions
export function chunkText(text: string, chunkSize = AI_CONFIG.chunkSize, overlap = AI_CONFIG.chunkOverlap): string[] {
  if (!text || text.length <= chunkSize) return [text];
  
  const chunks: string[] = [];
  let start = 0;
  
  while (start < text.length) {
    let end = start + chunkSize;
    
    // Try to break at sentence or paragraph boundary
    if (end < text.length) {
      const breakPoints = ['\n\n', '.\n', '. ', '\n'];
      for (const bp of breakPoints) {
        const idx = text.lastIndexOf(bp, end);
        if (idx > start + chunkSize * 0.5) {
          end = idx + bp.length;
          break;
        }
      }
    }
    
    chunks.push(text.slice(start, Math.min(end, text.length)));
    start = end - overlap;
    if (start >= text.length) break;
  }
  
  return chunks;
}

export async function callAI(
  apiKey: string,
  messages: Array<{ role: string; content: string }>,
  options: {
    model?: string;
    temperature?: number;
    jsonMode?: boolean;
    tools?: any[];
    toolChoice?: any;
    maxTokens?: number;
  } = {}
): Promise<{ content: string; usage?: any; error?: string }> {
  const {
    model = AI_CONFIG.defaultModel,
    temperature = AI_CONFIG.temperature.balanced,
    jsonMode = false,
    tools,
    toolChoice,
    maxTokens = 4096,
  } = options;

  let lastError: Error | null = null;
  
  for (let attempt = 1; attempt <= AI_CONFIG.maxRetries; attempt++) {
    try {
      const body: any = {
        model,
        messages,
        temperature,
        max_tokens: maxTokens,
      };

      if (jsonMode) {
        body.response_format = { type: "json_object" };
      }

      if (tools) {
        body.tools = tools;
        if (toolChoice) body.tool_choice = toolChoice;
      }

      const response = await fetch(AI_CONFIG.gateway, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        if (response.status === 429) {
          return { content: "", error: "Rate limit exceeded. Please try again later." };
        }
        if (response.status === 402) {
          return { content: "", error: "Usage limit reached. Please add credits." };
        }
        throw new Error(`AI gateway error: ${response.status}`);
      }

      const data = await response.json();
      
      // Handle tool calls
      if (data.choices?.[0]?.message?.tool_calls) {
        const toolCall = data.choices[0].message.tool_calls[0];
        return {
          content: toolCall.function.arguments,
          usage: data.usage,
        };
      }

      return {
        content: data.choices?.[0]?.message?.content || "",
        usage: data.usage,
      };
    } catch (error) {
      lastError = error as Error;
      console.error(`AI call attempt ${attempt} failed:`, error);
      
      if (attempt < AI_CONFIG.maxRetries) {
        await new Promise(r => setTimeout(r, AI_CONFIG.retryDelay * attempt));
      }
    }
  }

  return { content: "", error: lastError?.message || "AI call failed after retries" };
}

export function buildContext(
  project: any,
  documents: any[],
  answers: any[],
  prd?: any
): string {
  let context = `PROJECT: ${project?.name || "Unnamed Project"}
DOMAIN: ${project?.domain || "Not specified"}
DESCRIPTION: ${project?.description || "No description"}
PROBLEM STATEMENT: ${project?.problem_statement || "Not provided"}
TARGET USERS: ${project?.target_users || "Not specified"}
CONSTRAINTS: ${project?.constraints || "None specified"}
TIMELINE: ${project?.timeline_goal || "Not specified"}

`;

  if (documents?.length) {
    context += `DOCUMENTS:\n`;
    documents.forEach(d => {
      context += `[${d.file_name}]: ${d.extracted_text?.substring(0, 3000) || "No content"}\n\n`;
    });
  }

  if (answers?.length) {
    context += `ANSWERED QUESTIONS:\n`;
    answers.forEach(a => {
      if (a.answer || a.ai_generated_answer) {
        context += `Q: ${a.question_text || "Unknown question"}\nA: ${a.answer || a.ai_generated_answer}\n\n`;
      }
    });
  }

  if (prd?.content) {
    context += `EXISTING PRD:\n${JSON.stringify(prd.content, null, 2)}\n`;
  }

  return context;
}
