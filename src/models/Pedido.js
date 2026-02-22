const mongoose = require('mongoose');
const { Schema } = mongoose;

const itemPedidoSchema = new Schema({
  productoId: {
    type: Schema.Types.ObjectId,
    ref: 'Producto',
    required: true,
  },
  nombre: { 
    type: String,
    required: true,
  },
  cantidad: {
    type: Number,
    required: true,
    min: 1,
  },
});

const pedidoSchema = new Schema({
  proveedorId: {
    type: Schema.Types.ObjectId,
    ref: 'Proveedor', // Asumiendo que tienes un modelo de Proveedor
    required: true,
  },
  fechaPedido: {
    type: Date,
    default: Date.now,
  },
  fechaEntregaEsperada: {
    type: Date,
    required: true,
  },
  fechaRecepcion: {
    type: Date,
    default: null,
  },
  fechaCancelacion: {
    type: Date,
    default: null,
  },
  estado: {
    type: String,
    enum: ['pendiente', 'recibido', 'cancelado'],
    default: 'pendiente',
  },
  items: [itemPedidoSchema],
  observaciones: {
    type: String,
    default: '',
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

const Pedido = mongoose.model('Pedido', pedidoSchema);

module.exports = Pedido;