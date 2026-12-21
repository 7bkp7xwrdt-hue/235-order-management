
const Order = require('../models/Order');
const logger = require('../logger');

const validStatuses = [
    'Pending',
    'Sample',
    'Production',
    'Shipping',
    'Delivered',
    'Cancelled'
];

function handleError(res, error) {
    if (
        error.name === 'ValidationError' ||
        error.name === 'CastError'
    ) {
        return res.status(400).json({
            message: 'Invalid order data'
        });
    }

    logger.error({
        event: 'request_failed',
        error: { name: error.name, message: error.message }
    }, 'Unexpected error while handling an order request');

    return res.status(500).json({
        message: 'Internal server error'
    });
}

// CREATE ORDER
exports.createOrder = async (req, res) => {
    try {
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

        const order = await Order.create({
            customerName,
            email,
            product,
            quantity,
            country,
            notes,
            status: 'Pending'
        });

        req.log.info({ event: 'order_created', orderId: String(order._id), quantity: order.quantity },
            'Order created');

        res.status(201).json({
            message: 'Order created successfully',
            order
        });

    } catch (error) {
        handleError(res, error);
    }
};

// GET ALL ORDERS
exports.getOrders = async (req, res) => {
    try {
        const orders = await Order.find()
            .sort({ createdAt: -1 });

        res.status(200).json({
            total: orders.length,
            orders
        });

    } catch (error) {
        handleError(res, error);
    }
};

// GET SINGLE ORDER
exports.getOrderById = async (req, res) => {
    try {
        const order = await Order.findById(req.params.id);

        if (!order) {
            return res.status(404).json({
                message: 'Order not found'
            });
        }

        res.status(200).json(order);

    } catch (error) {
        handleError(res, error);
    }
};

// UPDATE ORDER STATUS
exports.updateOrder = async (req, res) => {
    try {
        const { status } = req.body || {};

        if (!validStatuses.includes(status)) {
            return res.status(400).json({
                message: 'Invalid order status'
            });
        }

        const order = await Order.findByIdAndUpdate(
            req.params.id,
            { status },
            { returnDocument: 'after', runValidators: true }
        );

        if (!order) {
            return res.status(404).json({
                message: 'Order not found'
            });
        }

        req.log.info({ event: 'order_updated', orderId: String(order._id), status: order.status },
            'Order status updated');

        res.status(200).json({
            message: 'Order updated successfully',
            order
        });

    } catch (error) {
        handleError(res, error);
    }
};

// DELETE ORDER
exports.deleteOrder = async (req, res) => {
    try {
        const order = await Order.findByIdAndDelete(
            req.params.id
        );

        if (!order) {
            return res.status(404).json({
                message: 'Order not found'
            });
        }

        req.log.info({ event: 'order_deleted', orderId: String(order._id) },
            'Order deleted');

        res.status(200).json({
            message: 'Order deleted successfully'
        });

    } catch (error) {
        handleError(res, error);
    }
};
