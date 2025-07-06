require('dotenv').config(); 
const mongoose = require('mongoose');
const Producto = require('../models/Producto'); 

async function migrarPrecios() {
  try {
    await mongoose.connect(process.env.MONGO_URI, { 
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log('Conectado a la base de datos');

    const productos = await Producto.find({});
    let updatedCount = 0;

    for (const producto of productos) {
      const precioCosto = producto.precio;
      const margenGanancia = 0.40;
      const precioVenta = precioCosto * (1 + margenGanancia);

      producto.precioVenta = precioVenta;
      await producto.save();
      updatedCount++;
    }

    console.log(`Se actualizaron ${updatedCount} productos con el precio de venta.`);
    mongoose.disconnect();
    console.log('Desconectado de la base de datos');

  } catch (error) {
    console.error('Error durante la migración:', error);
    mongoose.disconnect();
  }
}

migrarPrecios();