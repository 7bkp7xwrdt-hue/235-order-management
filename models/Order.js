const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({

    customerName: {
        type: String,
        required: true,
        trim: true
    },

    email: {
        type: String,
        required: true,
        trim: true
    },

    product: {
        type: String,
        required: true
    },

    quantity: {
        type: Number,
        required: true,
        min: 100
    },

    country: {
        type: String,
        required: true
    },

    notes: {
        type: String,
        default: ''
    },

    status: {
        type: String,
        enum: [
            'Pending',
            'Sample',
            'Production',
            'Shipping',
            'Delivered',
            'Cancelled'
        ],
        default: 'Pending'
    }

}, {
    timestamps: true
});

module.exports = mongoose.model('Order', orderSchema); 