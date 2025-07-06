const mongoose = require('mongoose');

const ventaSchema = new mongoose.Schema({
  fecha: { type: Date, default: Date.now },
  stockDescontado: { type: Boolean, default: false },
  estado: {
    type: String,
    enum: ['Pendiente', 'Completada', 'Cancelada', 'Devuelta', 'En Espera'],
    default: 'Completada'
  },
  items: [{
    producto: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Producto', 
      required: true
    },
    cantidad: { type: Number, required: true, min: 1 },
    precioUnitario: { type: Number, required: true, min: 0 },
    totalItem: { type: Number, required: true, min: 0 } // Calculado: cantidad * precioUnitario
  }],
  subtotal: { type: Number, required: true, min: 0 },
  descuento: { type: Number, default: 0, min: 0 }, // Opcional
  total: { type: Number, required: true, min: 0 }, // Calculado: subtotal - descuento
  metodoPago: { type: String }, 
  notas: { type: String } 
});

module.exports = mongoose.model('Venta', ventaSchema);
