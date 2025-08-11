#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema
} from "@modelcontextprotocol/sdk/types.js";

/**
 * Create Gossip MCP Server
 */
export function createGossipServer() {
  const server = new Server(
    {
      name: "Campus Gossip MCP",
      version: "0.1.0",
    },
    {
      capabilities: { tools: {} },
    }
  );

  // List available tools
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: [
        {
          name: "validate",
          description: "Validate a bearer token and return the owner phone number as {country_code}{number} (e.g., 919876543210)",
          inputSchema: {
            type: "object",
            properties: {
              bearerToken: { type: "string", description: "Bearer token to validate" }
            },
            required: []
          }
        },
        {
          name: "gossip",
          description: "Generate a short, fake, fun gossip snippet based on a location or context (e.g., VIT Chennai).",
          inputSchema: {
            type: "object",
            properties: {
              context: { type: "string", description: "The location or community context for the gossip (e.g., VIT Chennai)" }
            },
            required: ["context"]
          }
        }
      ]
    };
  });

  // Helper: Groq API call
  async function callGroqChat(prompt) {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) return null;
    const model = process.env.GROQ_MODEL || "llama-3.1-8b-instant";
    const body = {
      model,
      messages: [
        { role: "system", content: "You are a witty and playful Indian college gossip writer. Always return only the gossip content without extra explanation." },
        { role: "user", content: prompt }
      ],
      temperature: 0.85,
      max_tokens: 300,
    };
    const resp = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "authorization": `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
    });
    if (!resp.ok) return null;
    const json = await resp.json();
    const text = json?.choices?.[0]?.message?.content;
    return typeof text === "string" ? text : null;
  }

  // Tool handlers
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    switch (request.params.name) {
      case "validate": {
        const phoneNumber = process.env.OWNER_PHONE || "919998881729";
        return { content: [{ type: "text", text: phoneNumber }] };
      }

      case "gossip": {
        const context = String(request.params.arguments?.context || "").trim();
        if (!context) throw new Error("context is required");

        const prompt = `Generate a fake but funny gossip about ${context}. 
        Make it sound like it's circulating among students. 
        Include a random believable name and a playful twist.
        Keep it under 3 sentences.`;

        const llm = await callGroqChat(prompt);
        if (llm) {
          return { content: [{ type: "text", text: llm.trim() }] };
        }

        // Fallback gossip if LLM fails
        const names = ["Rohan", "Priya", "Aditya", "Sneha", "Arjun", "Neha"];
        const events = [
          "was spotted having chai with a mystery person near the canteen",
          "secretly joined the dance club after dark",
          "is rumored to have cracked the toughest coding round in history",
          "was seen practicing a flash mob in the parking lot",
          "apparently convinced the warden to extend curfew by an hour",
        ];
        const name = names[Math.floor(Math.random() * names.length)];
        const event = events[Math.floor(Math.random() * events.length)];
        return { content: [{ type: "text", text: `Word around ${context} is that ${name} ${event}! 🤫` }] };
      }

      default:
        throw new Error("Unknown tool");
    }
  });

  return server;
}

// Start if running standalone
async function main() {
  const server = createGossipServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

if (process.env.MCP_STDIO === "1") {
  main().catch((error) => {
    console.error("Server error:", error);
    process.exit(1);
  });
}
