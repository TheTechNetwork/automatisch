import { createAgent } from 'langchain';
import { ChatAnthropic } from '@langchain/anthropic';
import { ChatOpenAI } from '@langchain/openai';
import { tool } from '@langchain/core/tools';
import { HumanMessage, AIMessage } from '@langchain/core/messages';
import { GraphRecursionError } from '@langchain/langgraph';

import { generateSchemaOutOfActionArguments } from '@/helpers/mcp.ee.js';
import Config from '@/models/config.js';
import AgentTool from '@/models/agent-tool.ee.js';
import App from '@/models/app.js';
import Connection from '@/models/connection.js';
import globalVariable from '@/engine/global-variable.js';

const providers = {
  anthropic: ChatAnthropic,
  openai: ChatOpenAI,
};

const defaultModels = {
  anthropic: 'claude-sonnet-5-6',
  openai: 'gpt-4o',
};

// Claude Sonnet 5.6 rejects requests that set a temperature.
const defaultModelOptions = {
  anthropic: { maxTokens: 16000 },
  openai: { temperature: 0 },
};

// Every iteration is a model call followed by its tool calls.
const MAX_ITERATIONS = 15;
const RECURSION_LIMIT = MAX_ITERATIONS * 2 + 1;

/**
 * Keep the shape flows already use: a string, or a list of text blocks.
 * Models that reason also return reasoning blocks, which are left out.
 */
function getOutput(message) {
  if (!Array.isArray(message.content)) {
    return message.content;
  }

  return message.content.filter(({ type }) => type === 'text');
}

async function invokeAgent(agent, messages) {
  try {
    const result = await agent.invoke(
      { messages },
      { recursionLimit: RECURSION_LIMIT }
    );

    return getOutput(result.messages.at(-1));
  } catch (error) {
    if (error instanceof GraphRecursionError) {
      return 'Agent stopped due to max iterations.';
    }

    throw error;
  }
}

export async function getAgentTools(agentId) {
  const agentTools = await AgentTool.query().where({ agent_id: agentId });
  return agentTools;
}

export async function generateTools(agentTools) {
  const tools = [];
  for (const agentTool of agentTools) {
    if (agentTool.type === 'app') {
      // Handle app-based tools
      const { appKey, actions } = agentTool;
      const app = await App.findOneByKey(appKey);
      const appActions = app.actions || [];

      for (const actionKey of actions) {
        const appAction = appActions.find(({ key }) => key === actionKey);
        if (appAction) {
          const toolName = `${appKey}_${appAction.key}`;
          const toolSchema = generateSchemaOutOfActionArguments(
            appAction.substeps.find(({ key }) => key === 'chooseTrigger')
              .arguments
          );

          const toolInstance = tool(
            async (input) => {
              const $ = await globalVariable({
                app,
                connection: await Connection.query().findById(
                  agentTool.connectionId
                ),
                testRun: false,
                step: {
                  parameters: input,
                },
              });

              console.log(
                `Running tool: ${appKey}.${toolName} with input:`,
                input
              );

              try {
                await appAction.run($);
                const actionOutput = $.actionOutput.data;

                return JSON.stringify(actionOutput.raw);
              } catch (error) {
                console.log(`Error running tool ${appKey}.${toolName}:`, error);
                return '';
              }
            },
            {
              name: toolName,
              description: appAction.description,
              schema: toolSchema,
            }
          );

          tools.push(toolInstance);
        }
      }
    }
    // TODO: cover flow agent tools
  }

  return tools;
}

export default async function runAgent(agent, { prompt, messages }) {
  // Validate input - must have either prompt or messages
  if (!prompt && !messages) {
    throw new Error('Either prompt or messages must be provided');
  }

  const { provider, key } = await Config.getDefaultAiProviderWithKey();

  const ProviderClass = providers[provider];
  const providerApiKey = key;
  const defaultModel = defaultModels[provider];

  const agentTools = await getAgentTools(agent.id);
  const tools = await generateTools(agentTools);

  const llm = new ProviderClass({
    model: defaultModel,
    apiKey: providerApiKey,
    ...defaultModelOptions[provider],
  });

  const conversation = [];
  let userPrompt;

  if (messages && messages.length > 0) {
    // Conversation mode with history
    for (const message of messages.slice(0, -1)) {
      if (message.role === 'user') {
        conversation.push(new HumanMessage(message.content));
      } else if (message.role === 'assistant') {
        conversation.push(new AIMessage(message.content));
      }
    }

    // Get the latest user message
    const latestMessage = messages[messages.length - 1];
    if (latestMessage.role !== 'user') {
      throw new Error('Last message must be from user');
    }

    userPrompt = latestMessage.content;
  } else {
    // Simple mode with just a prompt
    userPrompt = prompt;
  }

  conversation.push(new HumanMessage(userPrompt));

  const toolCallingAgent = createAgent({
    model: llm,
    tools,
    systemPrompt: agent.instructions || 'You are a helpful assistant.',
  });

  try {
    const output = await invokeAgent(toolCallingAgent, conversation);

    const executionData = {
      output,
      intermediateSteps: [],
    };

    const outputText = output?.[0]?.text || output;

    await agent.$relatedQuery('agentExecutions').insert({
      agentId: agent.id,
      prompt: userPrompt,
      output: outputText,
      status: 'completed',
      finishedAt: new Date().toISOString(),
    });

    return executionData;
  } catch (error) {
    console.error('Agent execution error:', error);

    await agent.$relatedQuery('agentExecutions').insert({
      agentId: agent.id,
      prompt: userPrompt,
      output: error.message,
      status: 'failed',
      finishedAt: new Date().toISOString(),
    });

    throw new Error(`Agent execution failed: ${error.message}`, {
      cause: error,
    });
  }
}
