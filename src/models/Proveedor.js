const mongoose = require('mongoose');

const proveedorSchema = new mongoose.Schema({
  nombre: { type: String, required: true },
  descripcion: { type: String, required: true },
  contacto: { type: Number, required: true },
  ubicacion: { type: String, required: true },
  activo: { type: Boolean, default: true }
});

module.exports = mongoose.model('Proveedor', proveedorSchema);
