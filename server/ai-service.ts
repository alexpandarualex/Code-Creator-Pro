import OpenAI from "openai";

const gemini = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY || "dummy-key",
  baseURL: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL,
});

interface ExtractionSchema {
  requiredFields: Array<{
    name: string;
    type: string;
    label: string;
    description?: string;
    required: boolean;
  }>;
}

interface ExtractionResult {
  extractedData: Record<string, unknown>;
  missingFields: string[];
}

class AIService {
  async extractQuoteData(
    text: string,
    systemPrompt: string,
    schema: ExtractionSchema,
    knowledgeContext: string
  ): Promise<ExtractionResult> {
    const schemaDescription = schema.requiredFields
      .map(f => `- ${f.name} (${f.type}): ${f.label}${f.description ? ` - ${f.description}` : ""}${f.required ? " [REQUIRED]" : " [OPTIONAL]"}`)
      .join("\n");

    const prompt = `${systemPrompt}

KNOWLEDGE BASE CONTEXT:
${knowledgeContext || "No additional context available."}

EXTRACTION SCHEMA:
${schemaDescription}

USER REQUEST/MESSAGE:
${text}

INSTRUCTIONS:
1. Extract all relevant information from the user's message according to the schema above.
2. Return a JSON object with two keys:
   - "extractedData": an object containing all extracted fields
   - "missingFields": an array of field names that are required but could not be extracted from the message

Return ONLY valid JSON, no additional text.`;

    try {
      const response = await gemini.chat.completions.create({
        model: "gemini-2.5-flash",
        max_tokens: 2048,
        messages: [{ role: "user", content: prompt }],
      });

      const content = response.choices[0]?.message?.content || "";
      
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error("No JSON found in response");
      }

      const result = JSON.parse(jsonMatch[0]) as ExtractionResult;
      return {
        extractedData: result.extractedData || {},
        missingFields: result.missingFields || [],
      };
    } catch (error) {
      console.error("AI extraction error:", error);
      return {
        extractedData: {},
        missingFields: schema.requiredFields.filter(f => f.required).map(f => f.name),
      };
    }
  }

  async chat(
    message: string,
    systemPrompt: string,
    knowledgeContext: string
  ): Promise<string> {
    const prompt = `${systemPrompt}

KNOWLEDGE BASE CONTEXT:
${knowledgeContext || "No additional context available."}

You are a helpful assistant that helps customers with their inquiries. Be friendly, professional, and helpful. Answer questions based on the knowledge base context provided. If you don't have enough information, guide the customer to provide more details about their needs.

USER MESSAGE:
${message}`;

    try {
      const response = await gemini.chat.completions.create({
        model: "gemini-2.5-flash",
        max_tokens: 1024,
        messages: [{ role: "user", content: prompt }],
      });

      return response.choices[0]?.message?.content || "I apologize, but I'm having trouble processing your request right now.";
    } catch (error) {
      console.error("AI chat error:", error);
      return "I apologize, but I'm having trouble processing your request right now. Please try again or contact us directly.";
    }
  }

  async transcribeAudio(audioBuffer: Buffer, mimeType: string): Promise<string> {
    try {
      const base64Audio = audioBuffer.toString("base64");
      
      const response = await gemini.chat.completions.create({
        model: "gemini-2.5-flash",
        max_tokens: 1024,
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: "Transcribe this audio message to text. Return ONLY the transcription, nothing else. If the audio is unclear or empty, return 'UNCLEAR_AUDIO'.",
              },
              {
                type: "input_audio",
                input_audio: {
                  data: base64Audio,
                  format: mimeType.includes("webm") ? "webm" : "wav",
                },
              } as any,
            ],
          },
        ],
      });

      const transcription = response.choices[0]?.message?.content?.trim() || "";
      if (transcription === "UNCLEAR_AUDIO" || !transcription) {
        throw new Error("Audio unclear or empty");
      }
      return transcription;
    } catch (error) {
      console.error("AI transcription error:", error);
      throw error;
    }
  }

  async generateMissingFieldsEmail(
    missingFields: string[],
    clientName: string,
    systemPrompt: string
  ): Promise<string> {
    const prompt = `${systemPrompt}

Generate a friendly, professional email to request the following missing information from the customer:
Customer Name: ${clientName}
Missing Fields: ${missingFields.join(", ")}

The email should:
1. Be polite and professional
2. Clearly explain what information is needed
3. Explain why this information is necessary for an accurate quote
4. Thank the customer for their interest

Return ONLY the email body text, no subject line.`;

    try {
      const response = await gemini.chat.completions.create({
        model: "gemini-2.5-flash",
        max_tokens: 1024,
        messages: [{ role: "user", content: prompt }],
      });

      return response.choices[0]?.message?.content || `Dear ${clientName},\n\nThank you for your interest. To provide you with an accurate quote, we need the following additional information:\n\n${missingFields.map(f => `- ${f}`).join("\n")}\n\nPlease reply to this email with these details.\n\nBest regards`;
    } catch (error) {
      console.error("AI email generation error:", error);
      return `Dear ${clientName},\n\nThank you for your interest. To provide you with an accurate quote, we need the following additional information:\n\n${missingFields.map(f => `- ${f}`).join("\n")}\n\nPlease reply to this email with these details.\n\nBest regards`;
    }
  }
}

export const aiService = new AIService();
