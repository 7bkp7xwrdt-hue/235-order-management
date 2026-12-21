const express = require('express');
const router = express.Router();
router.use((req, res, next) => {
    const apiKey = req.headers['x-api-key'];

    if (!process.env.API_KEY ||
        apiKey !== process.env.API_KEY) {
        req.log.warn({ event: 'auth_failed', path: req.originalUrl.split('?')[0] },
            'Rejected request with missing or invalid API key');
        return res.status(401).json({
            message: 'Unauthorized access'
        });
    }

    next();
});

const {
    createOrder,
    getOrders,
    getOrderById,
    updateOrder,
    deleteOrder
} = require('../controllers/orderController');

// Create a new order
router.post('/', createOrder);

// Get all orders
router.get('/', getOrders);

// Get a single order
router.get('/:id', getOrderById);

// Update order status
router.put('/:id', updateOrder);

// Delete an order
router.delete('/:id', deleteOrder);

module.exports = router;