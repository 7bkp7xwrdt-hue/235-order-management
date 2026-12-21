const request = require('supertest');
const mongoose = require('mongoose');
const createApp = require('../app');
const Order = require('../models/Order');
const db = require('./helpers/db');

const app = createApp();
const KEY = process.env.API_KEY;

const validOrder = () => ({
    customerName: 'Test Customer',
    email: 'test@example.com',
    product: 'Pajamas',
    quantity: 100,
    country: 'Saudi Arabia',
    notes: 'Automated test order'
});

const api = {
    post: (body) => request(app).post('/api/orders').set('x-api-key', KEY).send(body),
    list: () => request(app).get('/api/orders').set('x-api-key', KEY),
    get: (id) => request(app).get(`/api/orders/${id}`).set('x-api-key', KEY),
    put: (id, body) => request(app).put(`/api/orders/${id}`).set('x-api-key', KEY).send(body),
    del: (id) => request(app).delete(`/api/orders/${id}`).set('x-api-key', KEY)
};

beforeAll(async () => { await db.connect(); });
afterEach(async () => { await db.clear(); });
afterAll(async () => { await db.close(); });

describe('Test database safety', () => {
    test('uses a separate database ending in -test', async () => {
        expect(mongoose.connection.name).toBe(db.TEST_DB);
        expect(mongoose.connection.name).toMatch(/-test$/);
        const host = mongoose.connection.host;
        expect(host).not.toMatch(/mongodb\.net$/); // never MongoDB Atlas
        console.info(`Test MongoDB ${await db.serverVersion()} at ${host}, database ${mongoose.connection.name}`);
    });
});

describe('Public endpoints', () => {
    test('GET /health returns 200 with status OK and uptime', async () => {
        const res = await request(app).get('/health');
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('OK');
        expect(typeof res.body.uptime).toBe('number');
    });

    test('GET / returns API information', async () => {
        const res = await request(app).get('/');
        expect(res.status).toBe(200);
        expect(res.body.message).toBe('235 Order Management API');
    });
});

describe('API key authentication', () => {
    test('rejects order routes without a key (401)', async () => {
        const res = await request(app).get('/api/orders');
        expect(res.status).toBe(401);
        expect(res.body.message).toBe('Unauthorized access');
    });

    test('rejects order routes with a wrong key (401)', async () => {
        const res = await request(app).post('/api/orders').set('x-api-key', 'wrong-key').send(validOrder());
        expect(res.status).toBe(401);
        expect(await Order.countDocuments()).toBe(0);
    });

    test('rejects /metrics without a key (401)', async () => {
        const res = await request(app).get('/metrics');
        expect(res.status).toBe(401);
    });

    test('serves Prometheus metrics with a valid key', async () => {
        await request(app).get('/health');
        const res = await request(app).get('/metrics').set('x-api-key', KEY);
        expect(res.status).toBe(200);
        expect(res.text).toContain('http_requests_total');
        expect(res.text).toContain('http_request_duration_seconds');
    });
});

describe('Create order (POST /api/orders)', () => {
    test('creates an order and saves it in the database (201)', async () => {
        const res = await api.post(validOrder());
        expect(res.status).toBe(201);
        expect(res.body.message).toBe('Order created successfully');
        expect(res.body.order).toMatchObject({ product: 'Pajamas', quantity: 100, status: 'Pending' });
        expect(res.body.order.createdAt).toBeDefined();
        expect(res.body.order.updatedAt).toBeDefined();

        const saved = await Order.findById(res.body.order._id);
        expect(saved.customerName).toBe('Test Customer');
    });

    test('always starts a new order as Pending', async () => {
        const res = await api.post({ ...validOrder(), status: 'Delivered' });
        expect(res.status).toBe(201);
        expect(res.body.order.status).toBe('Pending');
    });

    test('rejects quantity below the 100-piece minimum (400)', async () => {
        const res = await api.post({ ...validOrder(), quantity: 99 });
        expect(res.status).toBe(400);
        expect(await Order.countDocuments()).toBe(0);
    });

    test.each([
        ['zero quantity', { quantity: 0 }],
        ['negative quantity', { quantity: -5 }],
        ['decimal quantity', { quantity: 150.5 }],
        ['quantity as text', { quantity: '100' }],
        ['missing customer name', { customerName: undefined }],
        ['empty product', { product: '   ' }],
        ['missing country', { country: undefined }],
        ['invalid e-mail', { email: 'not-an-email' }],
        ['notes not a string', { notes: 123 }]
    ])('rejects %s (400)', async (_label, change) => {
        const res = await api.post({ ...validOrder(), ...change });
        expect(res.status).toBe(400);
        expect(await Order.countDocuments()).toBe(0);
    });
});

describe('Read orders (GET)', () => {
    test('lists all orders, newest first', async () => {
        const first = await api.post({ ...validOrder(), product: 'First' });
        await new Promise((r) => setTimeout(r, 20));
        const second = await api.post({ ...validOrder(), product: 'Second' });

        const res = await api.list();
        expect(res.status).toBe(200);
        expect(res.body.total).toBe(2);
        expect(res.body.orders[0]._id).toBe(second.body.order._id);
        expect(res.body.orders[1]._id).toBe(first.body.order._id);
    });

    test('returns one order by id', async () => {
        const created = await api.post(validOrder());
        const res = await api.get(created.body.order._id);
        expect(res.status).toBe(200);
        expect(res.body._id).toBe(created.body.order._id);
    });

    test('returns 404 for an unknown id', async () => {
        const res = await api.get(new mongoose.Types.ObjectId().toString());
        expect(res.status).toBe(404);
    });

    test('returns 400 for a malformed id', async () => {
        const res = await api.get('not-a-valid-id');
        expect(res.status).toBe(400);
    });
});

describe('Update order status (PUT)', () => {
    test('updates the status and saves it (200)', async () => {
        const created = await api.post(validOrder());
        const res = await api.put(created.body.order._id, { status: 'Production' });
        expect(res.status).toBe(200);
        expect(res.body.order.status).toBe('Production');
        expect((await Order.findById(created.body.order._id)).status).toBe('Production');
    });

    test.each(['Sample', 'Shipping', 'Delivered', 'Cancelled'])('accepts status %s', async (status) => {
        const created = await api.post(validOrder());
        const res = await api.put(created.body.order._id, { status });
        expect(res.status).toBe(200);
        expect(res.body.order.status).toBe(status);
    });

    test.each([['unknown value', { status: 'Lost' }], ['wrong case', { status: 'pending' }], ['missing status', {}]])(
        'rejects %s (400)', async (_label, body) => {
            const created = await api.post(validOrder());
            const res = await api.put(created.body.order._id, body);
            expect(res.status).toBe(400);
            expect((await Order.findById(created.body.order._id)).status).toBe('Pending');
        });

    test('returns 404 when the order does not exist', async () => {
        const res = await api.put(new mongoose.Types.ObjectId().toString(), { status: 'Shipping' });
        expect(res.status).toBe(404);
    });
});

describe('Delete order (DELETE)', () => {
    test('deletes the order (200) and it is gone afterwards', async () => {
        const created = await api.post(validOrder());
        const res = await api.del(created.body.order._id);
        expect(res.status).toBe(200);
        expect(res.body.message).toBe('Order deleted successfully');
        expect((await api.get(created.body.order._id)).status).toBe(404);
    });

    test('returns 404 for an unknown id', async () => {
        const res = await api.del(new mongoose.Types.ObjectId().toString());
        expect(res.status).toBe(404);
    });
});
