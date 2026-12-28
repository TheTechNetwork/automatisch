import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';

import basicAuth from '@/helpers/basic-auth.js';

describe('basicAuth', () => {
  let app;

  beforeEach(() => {
    app = express();
    app.use(basicAuth({ username: 'admin', password: 'pass:wörd' }));
    app.get('/', (request, response) => response.send('dashboard'));
  });

  it('should let in requests with the right credentials', async () => {
    const response = await request(app).get('/').auth('admin', 'pass:wörd');

    expect(response.status).toBe(200);
    expect(response.text).toBe('dashboard');
  });

  it.each([
    ['a wrong password', 'admin', 'nope'],
    ['a wrong username', 'root', 'pass:wörd'],
    ['empty credentials', '', ''],
  ])('should refuse %s', async (_, username, password) => {
    const response = await request(app).get('/').auth(username, password);

    expect(response.status).toBe(401);
    expect(response.headers['www-authenticate']).toMatch(/^Basic/);
  });

  it('should ask for credentials when there are none', async () => {
    const response = await request(app).get('/');

    expect(response.status).toBe(401);
    expect(response.headers['www-authenticate']).toMatch(/^Basic/);
  });
});
