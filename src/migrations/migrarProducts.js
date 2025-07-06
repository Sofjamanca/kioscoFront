// migrarProductos.js
require('dotenv').config();
const mongoose = require('mongoose');
const Producto = require('../models/Producto');

(async () => {
  await mongoose.connect(process.env.MONGO_URI);

  // Actualizamos todos los productos que no tengan el campo 'activo'
  const result = await Producto.updateMany(
    { activo: { $exists: false } },
    { $set: { activo: true } }
  );
  console.log(`Documentos modificados: ${result.modifiedCount}`);

  process.exit();
})();
