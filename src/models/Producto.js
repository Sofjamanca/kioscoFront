const mongoose = require('mongoose');

const productoSchema = new mongoose.Schema({
  nombre: { type: String, required: true },
  precio: { type: Number, required: true },
  precioVenta: { type: Number },
  stock: { type: Number, required: true },
  categoria: { type: String, required: true },
  image: { type: String },
  imageHash: { type: String, index: true },
  activo: { type: Boolean, default: true }
});

module.exports = mongoose.model('Producto', productoSchema);
