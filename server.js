require('dotenv').config();

const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const promClient = require('prom-client');
const orderRoutes = require('./routes/orderRoutes');

const app = express();

// Prometheus Monitoring
const register = new promClient.Registry();

promClient.collectDefaultMetrics({ register });

const httpRequests = new promClient.Counter({
    name: 'http_requests_total',
    help: 'Total HTTP requests',
    labelNames: ['method', 'status_code'],
    registers: [register]
});

const httpDuration = new promClient.Histogram({
    name: 'http_request_duration_seconds',
    help: 'HTTP request duration in seconds',
    labelNames: ['method', 'status_code'],
    registers: [register]
});

// Monitoring Middleware
app.use((req, res, next) => {
    const end = httpDuration.startTimer();

    res.on('finish', () => {
        const labels = {
            method: req.method,
            status_code: String(res.statusCode)
        };

        httpRequests.inc(labels);
        end(labels);
    });

    next();
});

app.use(cors());
app.use(express.json());
app.use('/api/orders', orderRoutes);

const PORT = process.env.PORT || 5000;

app.get('/', (req, res) => {
    res.json({
        message: '235 Order Management API',
        status: 'Running',
        version: '1.0.0'
    });
});

app.get('/health', (req, res) => {
    res.status(200).json({
        status: 'OK',
        uptime: process.uptime()
    });
});

// Prometheus Metrics Endpoint
app.get('/metrics', async (req, res) => {
    if (!process.env.API_KEY ||
        req.headers['x-api-key'] !== process.env.API_KEY) {
        return res.status(401).json({
            message: 'Unauthorized access'
        });
    }

    res.set('Content-Type', register.contentType);
    res.end(await register.metrics());
});

// MongoDB Connection
mongoose.connect(process.env.MONGO_URI)
    .then(() => {
        console.log('MongoDB connected successfully');

        app.listen(PORT, '0.0.0.0', () => {
            console.log(`Server running on port ${PORT}`);
        });
    })
    .catch((error) => {
        console.error('MongoDB connection failed:', error.message);
        process.exit(1);
    });