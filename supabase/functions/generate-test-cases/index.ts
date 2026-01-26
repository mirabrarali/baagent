import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface UserStory {
  id: string;
  title: string;
  description: string | null;
  parent_id: string | null;
  content: {
    acceptanceCriteria?: string[];
    edgeCases?: string[];
    priority?: string;
    storyPoints?: number;
  };
}

interface TestCase {
  title: string;
  description: string;
  parent_id: string;
  type: "test_case";
  content: {
    testSteps: string[];
    expectedResult: string;
    testType: "positive" | "negative" | "boundary";
    priority: "high" | "medium" | "low";
  };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { userStories, projectId } = await req.json();

    if (!userStories || !Array.isArray(userStories) || userStories.length === 0) {
      return new Response(
        JSON.stringify({ error: "No user stories provided" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!projectId) {
      return new Response(
        JSON.stringify({ error: "Project ID is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    // Build the prompt with all selected user stories
    const storiesContext = userStories.map((story: UserStory, index: number) => {
      const ac = story.content?.acceptanceCriteria?.join("\n  - ") || "None";
      const edges = story.content?.edgeCases?.join("\n  - ") || "None";
      return `
User Story ${index + 1}:
- ID: ${story.id}
- Title: ${story.title}
- Description: ${story.description || "No description"}
- Acceptance Criteria:
  - ${ac}
- Edge Cases:
  - ${edges}
- Priority: ${story.content?.priority || "medium"}
`;
    }).join("\n---\n");

    const systemPrompt = `You are a QA test case designer expert. Your job is to create comprehensive test cases for software user stories.

For each user story, you MUST generate:
1. **Positive Test Cases**: Test the happy path and normal functionality
2. **Boundary Value Analysis (BVA) Test Cases**: Test edge values, limits, min/max values
3. **Negative Test Cases**: Test invalid inputs, error conditions, edge cases

Each test case should include:
- Clear, descriptive title
- Step-by-step test steps
- Expected result
- Test type (positive, negative, or boundary)
- Priority based on the user story priority

Return a JSON object with a "testCases" array. Each test case must have:
{
  "title": "Test case title",
  "description": "Brief description of what is being tested",
  "parent_id": "the user story ID this test belongs to",
  "testSteps": ["Step 1", "Step 2", ...],
  "expectedResult": "What should happen",
  "testType": "positive" | "negative" | "boundary",
  "priority": "high" | "medium" | "low"
}`;

    const userPrompt = `Generate comprehensive test cases for the following user stories. Include positive tests, boundary value analysis tests, and negative tests for each story.

${storiesContext}

Return ONLY valid JSON with the structure: { "testCases": [...] }`;

    console.log("Generating test cases for", userStories.length, "user stories");

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again later." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "Payment required. Please add credits to your workspace." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      throw new Error(`AI gateway error: ${response.status}`);
    }

    const aiResponse = await response.json();
    const content = aiResponse.choices?.[0]?.message?.content;

    if (!content) {
      throw new Error("No content in AI response");
    }

    console.log("AI response received, parsing...");

    // Parse JSON from response
    let parsed;
    try {
      // Try to extract JSON from the response
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        parsed = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error("No JSON found in response");
      }
    } catch (parseError) {
      console.error("Parse error:", parseError);
      console.error("Content:", content);
      throw new Error("Failed to parse AI response as JSON");
    }

    if (!parsed.testCases || !Array.isArray(parsed.testCases)) {
      throw new Error("Invalid response structure - missing testCases array");
    }

    // Format test cases for database insertion
    const formattedTestCases: TestCase[] = parsed.testCases.map((tc: any, index: number) => ({
      title: tc.title || `Test Case ${index + 1}`,
      description: tc.description || "",
      parent_id: tc.parent_id,
      type: "test_case" as const,
      content: {
        testSteps: tc.testSteps || [],
        expectedResult: tc.expectedResult || "",
        testType: tc.testType || "positive",
        priority: tc.priority || "medium",
      },
    }));

    console.log("Generated", formattedTestCases.length, "test cases");

    return new Response(
      JSON.stringify({ testCases: formattedTestCases }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error generating test cases:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
