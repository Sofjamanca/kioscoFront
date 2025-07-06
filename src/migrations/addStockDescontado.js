require('dotenv').config(); 
const mongoose = require('mongoose');
const Venta = require('../models/Venta'); 

async function stockDescontado() {
    try {
        await mongoose.connect(process.env.MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true });
        console.log('Conectado a MongoDB');

        const resultCompletadas = await Venta.updateMany(
            { estado: 'Completada', stockDescontado: { $exists: false } },
            { $set: { stockDescontado: true } }
        );
        console.log(`Se actualizaron ${resultCompletadas.modifiedCount} ventas completadas para añadir stockDescontado: true`);

        const resultOtras = await Venta.updateMany(
            { estado: { $ne: 'Completada' }, stockDescontado: { $exists: false } },
            { $set: { stockDescontado: false } }
        );
        console.log(`Se actualizaron ${resultOtras.modifiedCount} otras ventas para añadir stockDescontado: false`);

        console.log('Migración completada');
        mongoose.disconnect();
    } catch (error) {
        console.error('Error durante la migración:', error);
        mongoose.disconnect();
    }
}

stockDescontado();