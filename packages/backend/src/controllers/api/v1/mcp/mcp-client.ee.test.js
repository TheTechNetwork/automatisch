import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import nock from 'nock';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

import app from '../../../../app.js';
import McpSession from '@/models/mcp-session.ee.js';
import { createMcpServer } from '@/factories/mcp-server.js';
import { createMcpTool } from '@/factories/mcp-tool.js';
import { createConnection } from '@/factories/connection.js';
import * as license from '@/helpers/license.ee.js';

// Talks to the server through the client of the MCP SDK, without any mocks.
describe('MCP client', () => {
  let httpServer, url, client, transport;

  beforeEach(async () => {
    vi.spyOn(license, 'hasValidLicense').mockResolvedValue(true);

    const mcpServer = await createMcpServer();
    const connection = await createConnection({
      key: 'ntfy',
      formattedData: { serverUrl: 'https://ntfy.sh' },
    });

    await createMcpTool({
      mcpServerId: mcpServer.id,
      connectionId: connection.id,
      appKey: 'ntfy',
      action: 'sendMessage',
    });

    httpServer = await new Promise((resolve) => {
      const server = app.listen(0, '127.0.0.1', () => resolve(server));
    });

    url = new URL(
      `http://127.0.0.1:${httpServer.address().port}/api/v1/mcp/${mcpServer.token}`
    );
    client = new Client({ name: 'test-client', version: '1.0.0' });
    transport = new StreamableHTTPClientTransport(url);
  });

  afterEach(async () => {
    await client.close();
    httpServer.closeAllConnections();
    await new Promise((resolve) => httpServer.close(resolve));
  });

  const callTool = () => {
    nock('https://ntfy.sh').post('/').reply(200, { id: 'message-id' });

    return client.callTool({
      name: 'ntfy_sendMessage',
      arguments: { topic: 'news', message: 'Hello', priority: 3, tags: [] },
    });
  };

  it('should list and call tools', async () => {
    await client.connect(transport);

    const { tools } = await client.listTools();
    const result = await callTool();

    expect(tools.map(({ name }) => name)).toStrictEqual(['ntfy_sendMessage']);
    expect(tools[0].inputSchema.type).toBe('object');
    expect(tools[0].inputSchema.properties.priority.anyOf[0]).toStrictEqual({
      type: 'number',
      enum: [5, 4, 3, 2, 1],
    });
    expect(result.isError).toBeFalsy();
    expect(JSON.stringify(result.content)).toContain('message-id');
  });

  it('should go on with a session after a restart of the server', async () => {
    await client.connect(transport);
    await client.listTools();

    // The runtime lives in memory, the session itself in the database.
    McpSession.removeRuntime(transport.sessionId);

    const { tools } = await client.listTools();
    const result = await callTool();

    expect(tools).toHaveLength(1);
    expect(JSON.stringify(result.content)).toContain('message-id');
  });
});
