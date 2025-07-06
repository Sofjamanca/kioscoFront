require('dotenv').config(); // Si utilizas variables de entorno para la conexión a MongoDB
const mongoose = require('mongoose');
const { bucket } = require('../../firebase-config.js'); // Asegúrate de que la ruta sea correcta
const Producto = require('../models/Producto.js'); // Asegúrate de que la ruta sea correcta
const crypto = require('crypto');
const axios = require('axios');

// Función para calcular el hash de la imagen
function calcularHashImagen(buffer) {
    const hash = crypto.createHash('sha256');
    hash.update(buffer);
    return hash.digest('hex');
}

async function actualizarProductosConImageHash() {
    try {
        // Conectar a la base de datos MongoDB
        await mongoose.connect(process.env.MONGO_URI, {
            useNewUrlParser: true,
            useUnifiedTopology: true,
        });
        console.log('Conectado a MongoDB');

        // Obtener todos los productos que tienen una URL de imagen y no tienen imageHash
        const productosSinHash = await Producto.find({ image: { $ne: null }, imageHash: { $exists: false } });
        console.log(`Se encontraron ${productosSinHash.length} productos sin imageHash.`);

        let contador = 0;
        for (const producto of productosSinHash) {
            try {
                console.log(`Procesando producto con ID: ${producto._id}, Imagen URL: ${producto.image}`);

                // Descargar la imagen desde la URL
                const response = await axios.get(producto.image, { responseType: 'arraybuffer' });
                const imageBuffer = Buffer.from(response.data);

                // Calcular el hash de la imagen
                const imageHash = calcularHashImagen(imageBuffer);
                console.log(`  Image Hash calculado: ${imageHash}`);

                // Actualizar el producto en la base de datos con el imageHash
                producto.imageHash = imageHash;
                await producto.save();
                contador++;
                console.log(`  Image Hash guardado para el producto.`);

            } catch (error) {
                console.error(`Error al procesar el producto con ID ${producto._id}:`, error.message);
                // Puedes decidir si quieres detener el script o continuar al siguiente producto en caso de error.
            }
        }

        console.log(`Se actualizaron ${contador} productos con el imageHash.`);
        mongoose.connection.close();
        console.log('Desconectado de MongoDB');

    } catch (error) {
        console.error('Error general:', error);
    }
}

// Ejecutar la función para actualizar los productos
actualizarProductosConImageHash();