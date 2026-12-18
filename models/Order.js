const { randomUUID } = require('crypto');

const orders = [];

class Order {
    constructor(data) {
        this.id = randomUUID();
        this.customerName = data.customerName;
        this.email = data.email;
        this.product = data.product;
        this.quantity = data.quantity;
        this.country = data.country;
        this.notes = data.notes || '';
        this.status = 'Pending';
        this.createdAt = new Date().toISOString();
        this.updatedAt = this.createdAt;
    }
}

module.exports = { Order, orders };