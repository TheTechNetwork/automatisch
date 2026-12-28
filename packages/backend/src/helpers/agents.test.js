import { beforeEach, describe, expect, it, vi } from 'vitest';
import nock from 'nock';

import runAgent from '@/helpers/agents.js';
import Config from '@/models/config.js';
import AgentExecution from '@/models/agent-execution.ee.js';
import { createAgent } from '@/factories/agent.js';
import { createAgentTool } from '@/factories/agent-tool.js';
import { createConnection } from '@/factories/connection.js';

describe('runAgent', () => {
  let agent, requests, responseCount;

  const toolInput = { topic: 'news', message: 'Hello', priority: 3, tags: [] };

  const useProvider = (provider) =>
    vi
      .spyOn(Config, 'getDefaultAiProviderWithKey')
      .mockResolvedValue({ provider, key: 'provider-key' });

  const record = (body) => {
    requests.push(body);
    return true;
  };

  const replyAsAnthropic = (stopReason, content) =>
    nock('https://api.anthropic.com')
      .post('/v1/messages', record)
      .reply(200, {
        id: `msg_${++responseCount}`,
        type: 'message',
        role: 'assistant',
        model: 'claude-sonnet-5-6',
        content,
        stop_reason: stopReason,
        stop_sequence: null,
        usage: { input_tokens: 1, output_tokens: 1 },
      });

  const replyAsOpenAi = (finishReason, message) =>
    nock('https://api.openai.com')
      .post('/v1/chat/completions', record)
      .reply(200, {
        id: `chatcmpl-${++responseCount}`,
        object: 'chat.completion',
        created: 1,
        model: 'gpt-4o',
        choices: [
          {
            index: 0,
            finish_reason: finishReason,
            message: { role: 'assistant', content: null, ...message },
          },
        ],
        usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
      });

  const mockNtfy = (times = 1) =>
    nock('https://ntfy.sh')
      .post('/', { topic: 'news', message: 'Hello' })
      .times(times)
      .reply(200, { id: 'message-id' });

  beforeEach(async () => {
    requests = [];
    responseCount = 0;
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const connection = await createConnection({
      key: 'ntfy',
      formattedData: { serverUrl: 'https://ntfy.sh' },
    });

    agent = await createAgent({ instructions: 'Send the news.' });
    await createAgentTool({
      agentId: agent.id,
      appKey: 'ntfy',
      actions: ['sendMessage'],
      connectionId: connection.id,
    });
  });

  it('should call tools and return the answer of Anthropic', async () => {
    useProvider('anthropic');
    replyAsAnthropic('tool_use', [
      { type: 'thinking', thinking: '', signature: 'signature' },
      {
        type: 'tool_use',
        id: 'toolu_1',
        name: 'ntfy_sendMessage',
        input: toolInput,
      },
    ]);
    replyAsAnthropic('end_turn', [
      { type: 'thinking', thinking: '', signature: 'signature' },
      { type: 'text', text: 'Sent!' },
    ]);
    const ntfy = mockNtfy();

    const result = await runAgent(agent, { prompt: 'Go' });

    expect(ntfy.isDone()).toBe(true);
    expect(result.intermediateSteps).toStrictEqual([]);
    expect(result.output).toHaveLength(1);
    expect(result.output[0]).toMatchObject({ type: 'text', text: 'Sent!' });

    expect(requests[0].model).toBe('claude-sonnet-5-6');
    expect(requests[0]).not.toHaveProperty('temperature');
    expect(requests[0]).not.toHaveProperty('top_p');
    expect(requests[0]).not.toHaveProperty('top_k');
    expect(JSON.stringify(requests[0].system)).toContain('Send the news.');
    expect(requests[0].tools[0].name).toBe('ntfy_sendMessage');

    // The reasoning has to go back unchanged, together with the tool's result.
    expect(requests[1].messages[1].content[0]).toStrictEqual({
      type: 'thinking',
      thinking: '',
      signature: 'signature',
    });
    expect(JSON.stringify(requests[1].messages[2])).toContain('message-id');

    const execution = await AgentExecution.query().findOne({
      agentId: agent.id,
    });
    expect(execution.output).toBe('Sent!');
    expect(execution.status).toBe('completed');
  });

  it('should call tools and return the answer of OpenAI', async () => {
    useProvider('openai');
    replyAsOpenAi('tool_calls', {
      tool_calls: [
        {
          id: 'call_1',
          type: 'function',
          function: {
            name: 'ntfy_sendMessage',
            arguments: JSON.stringify(toolInput),
          },
        },
      ],
    });
    replyAsOpenAi('stop', { content: 'Sent!' });
    const ntfy = mockNtfy();

    const result = await runAgent(agent, {
      messages: [
        { role: 'user', content: 'Hi' },
        { role: 'assistant', content: 'Hello' },
        { role: 'user', content: 'Go' },
      ],
    });

    expect(ntfy.isDone()).toBe(true);
    expect(result).toStrictEqual({ output: 'Sent!', intermediateSteps: [] });
    expect(requests[0].model).toBe('gpt-4o');
    expect(requests[0].temperature).toBe(0);
    expect(requests[0].messages.map(({ content }) => content)).toStrictEqual([
      [{ type: 'text', text: 'Send the news.' }],
      'Hi',
      'Hello',
      'Go',
    ]);
  });

  it('should stop an agent that never finishes', async () => {
    useProvider('anthropic');

    for (let count = 1; count <= 20; count++) {
      replyAsAnthropic('tool_use', [
        {
          type: 'tool_use',
          id: `toolu_${count}`,
          name: 'ntfy_sendMessage',
          input: toolInput,
        },
      ]);
    }

    mockNtfy(20);

    const result = await runAgent(agent, { prompt: 'Go' });

    expect(result.output).toBe('Agent stopped due to max iterations.');
    expect(requests).toHaveLength(16);
  });

  it('should record and rethrow errors of the provider', async () => {
    useProvider('anthropic');
    nock('https://api.anthropic.com')
      .post('/v1/messages')
      .reply(401, {
        type: 'error',
        error: { type: 'authentication_error', message: 'invalid x-api-key' },
      });

    await expect(runAgent(agent, { prompt: 'Go' })).rejects.toThrow(
      /Agent execution failed: .*invalid x-api-key/
    );

    const execution = await AgentExecution.query().findOne({
      agentId: agent.id,
    });
    expect(execution.status).toBe('failed');
  });
});
