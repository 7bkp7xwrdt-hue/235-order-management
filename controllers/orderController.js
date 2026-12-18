const { Order, orders } = require('../models/Order');

const validStatuses = [
    'Pending',
    'Confirmed',
    'Sampling',
    'Production',
    'Shipped',
    'Delivered'
];

// CREATE ORDER
exports.createOrder = (req, res) => {
    const {
        customerName,
        email,
        product,
        quantity,
        country,
        notes
    } = req.body || {};

    const requiredFields = [
        customerName, email, product, country
    ];

    if (
        requiredFields.some(
            value => typeof value !== 'string' || !value.trim()
        ) ||
        !Number.isInteger(quantity) ||
        quantity <= 0 ||
        (notes !== undefined && typeof notes !== 'string')
    ) {
        return res.status(400).json({
            message: 'Invalid or missing order fields'
        });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({
            message: 'Invalid email address'
        });
    }

    const order = new Order(req.body);

    orders.push(order);

    res.status(201).json({
        message: 'Order created successfully',
        order
    });
};

// GET ALL ORDERS
exports.getOrders = (req, res) => {
    res.status(200).json({
        total: orders.length,
        orders
    });
};

// GET SINGLE ORDER
exports.getOrderById = (req, res) => {
    const order = orders.find(
        item => item.id === req.params.id
    );

    if (!order) {
        return res.status(404).json({
            message: 'Order not found'
        });
    }

    res.status(200).json(order);
};

// UPDATE ORDER STATUS
exports.updateOrder = (req, res) => {
    const order = orders.find(
        item => item.id === req.params.id
    );

    if (!order) {
        return res.status(404).json({
            message: 'Order not found'
        });
    }

    const { status } = req.body || {};

    if (!validStatuses.includes(status)) {
        return res.status(400).json({
            message: 'Invalid order status'
        });
    }

    order.status = status;
    order.updatedAt = new Date().toISOString();

    res.status(200).json({
        message: 'Order updated successfully',
        order
    });
};

// DELETE ORDER
exports.deleteOrder = (req, res) => {
    const index = orders.findIndex(
        item => item.id === req.params.id
    );

    if (index === -1) {
        return res.status(404).json({
            message: 'Order not found'
        });
    }

    orders.splice(index, 1);

    res.status(200).json({
        message: 'Order deleted successfully'
    });
};