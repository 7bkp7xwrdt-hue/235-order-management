require('dotenv').config();

const fs = require('fs');
const mongoose = require('mongoose');
const logger = require('./logger');
const createApp = require('./app');

// In Docker Compose the API key is mounted as a Docker secret file.
// API_KEY (Render, .env) still works and takes priority.
if (!process.env.API_KEY && process.env.API_KEY_FILE) {
    try {
        process.env.API_KEY = fs.readFileSync(process.env.API_KEY_FILE, 'utf8').trim();
    } catch (error) {
        logger.error({ event: 'api_key_file_unreadable', file: process.env.API_KEY_FILE },
            'Could not read API_KEY_FILE');
    }
}

if (!process.env.API_KEY) {
    logger.warn({ event: 'api_key_missing' },
        'API_KEY is not set: all protected routes will return 401');
}

const app = createApp();
const PORT = process.env.PORT || 5000;

// MongoDB Connection
mongoose.connect(process.env.MONGO_URI)
    .then(() => {
        logger.info({ event: 'db_connected', database: mongoose.connection.name },
            'MongoDB connected successfully');

        app.listen(PORT, '0.0.0.0', () => {
            logger.info({ event: 'server_started', port: Number(PORT) },
                `Server running on port ${PORT}`);
        });
    })
    .catch((error) => {
        logger.fatal({ event: 'db_connection_failed', error: error.message },
            'MongoDB connection failed');
        process.exit(1);
    });
