import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY,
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
      const response = await openai.chat.completions.create({
        model: "gemini-2.5-flash",
        messages: [{ role: "user", content: prompt }],
        max_tokens: 2048,
      });

      const content = response.choices[0]?.message?.content || "";
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error("No JSON found in response");
      }

      const parsed = JSON.parse(jsonMatch[0]) as ExtractionResult;
      return {
        extractedData: parsed.extractedData || {},
        missingFields: parsed.missingFields || [],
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
    try {
      const response = await openai.chat.completions.create({
        model: "gemini-2.5-flash",
        messages: [
          {
            role: "system",
            content: `${systemPrompt}

KNOWLEDGE BASE CONTEXT:
${knowledgeContext || "No additional context available."}

You are a helpful assistant that helps customers with their inquiries. Be friendly, professional, and helpful. Answer questions based on the knowledge base context provided. If you don't have enough information, guide the customer to provide more details about their needs. Respond in Romanian language.`
          },
          { role: "user", content: message }
        ],
        max_tokens: 1024,
      });

      return response.choices[0]?.message?.content || "Îmi pare rău, nu am putut procesa cererea.";
    } catch (error) {
      console.error("AI chat error:", error);
      return "Îmi pare rău, dar am o problemă cu procesarea cererii tale. Te rog să încerci din nou sau să ne contactezi direct.";
    }
  }

  async transcribeAudio(audioBuffer: Buffer, mimeType: string): Promise<string> {
    try {
      const base64Audio = audioBuffer.toString("base64");
      const dataUrl = `data:${mimeType || "audio/webm"};base64,${base64Audio}`;
      
      console.log("[AI] Transcribing audio, size:", audioBuffer.length, "bytes, mime:", mimeType);
      
      const response = await openai.chat.completions.create({
        model: "gemini-2.5-flash",
        messages: [
          {
            role: "user",
            content: [
              {
                type: "image_url",
                image_url: { url: dataUrl }
              },
              {
                type: "text",
                text: "Transcrie acest mesaj audio în text. Returnează DOAR transcrierea, nimic altceva. Dacă audio-ul nu este clar sau este gol, returnează 'AUDIO_NECLAR'."
              }
            ]
          }
        ],
        max_tokens: 1024,
      });

      const transcription = response.choices[0]?.message?.content?.trim() || "";
      console.log("[AI] Transcription result:", transcription);
      
      if (transcription === "AUDIO_NECLAR" || !transcription) {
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
    try {
      const response = await openai.chat.completions.create({
        model: "gemini-2.5-flash",
        messages: [
          {
            role: "user",
            content: `${systemPrompt}

Generate a friendly, professional email to request the following missing information from the customer:
Customer Name: ${clientName}
Missing Fields: ${missingFields.join(", ")}

The email should:
1. Be polite and professional
2. Clearly explain what information is needed
3. Explain why this information is necessary for an accurate quote
4. Thank the customer for their interest

Return ONLY the email body text, no subject line.`
          }
        ],
        max_tokens: 1024,
      });

      return response.choices[0]?.message?.content || `Dear ${clientName},\n\nThank you for your interest. To provide you with an accurate quote, we need the following additional information:\n\n${missingFields.map(f => `- ${f}`).join("\n")}\n\nPlease reply to this email with these details.\n\nBest regards`;
    } catch (error) {
      console.error("AI email generation error:", error);
      return `Dear ${clientName},\n\nThank you for your interest. To provide you with an accurate quote, we need the following additional information:\n\n${missingFields.map(f => `- ${f}`).join("\n")}\n\nPlease reply to this email with these details.\n\nBest regards`;
    }
  }
}

export const aiService = new AIService();
