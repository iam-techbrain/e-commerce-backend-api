import { describe, it, expect } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app';
import { env } from '../src/config/env';

const app = createApp();

describe('Production API Smoke, Security & Zod Validation Tests', () => {
  it('GET / returns API info with security headers', async () => {
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('GET /health returns 200 ok with standard response format', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.error_message).toBeNull();
  });

  it('GET /metrics exposes Prometheus metrics', async () => {
    const res = await request(app).get('/metrics');
    expect(res.status).toBe(200);
    expect(res.text).toContain('http_request_duration_seconds');
  });

  it('POST /api/auth/register rejects extra/unauthorized fields via Zod strict()', async () => {
    const res = await request(app).post('/api/auth/register').send({
      username: 'testuser',
      email: 'test@example.com',
      password: 'password123',
      phone: '9999999999',
      gender: 'male',
      role: 'ADMIN'
    });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toBe('Schema validation failed!');
  });

  it('POST /api/auth/login rejects invalid email format', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'not-an-email',
      password: 'secret'
    });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('GET /api/dashboard/analytics blocks CUSTOMER role with 403', async () => {
    const token = jwt.sign(
      { id: 999, username: 'cust', email: 'cust@example.com', role: 'CUSTOMER' },
      env.JWT_SECRET
    );
    const res = await request(app)
      .get('/api/dashboard/analytics')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
  });

  it('POST /api/cart rejects invalid types via Zod', async () => {
    const token = jwt.sign(
      { id: 999, username: 'cust', email: 'cust@example.com', role: 'CUSTOMER' },
      env.JWT_SECRET
    );
    const res = await request(app)
      .post('/api/cart')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: 'bad', quantity: 0 });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });
});
