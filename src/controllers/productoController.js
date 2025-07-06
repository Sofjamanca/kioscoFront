const multer = require('multer');
const { bucket } = require('../../firebase-config.js');
const Producto = require('../models/Producto.js');
const crypto = require('crypto');
const sharp = require('sharp');
const upload = multer({ storage: multer.memoryStorage() }); 

function calcularHashImagen(buffer) {
  const hash = crypto.createHash('sha256');
  hash.update(buffer);
  return hash.digest('hex');
}

const calcularPrecioVenta = (precioCosto, margenGanancia = 0.40) => {
  return precioCosto * (1 + margenGanancia);
};


async function convertirAWebP(buffer) {
  try {
    const webpBuffer = await sharp(buffer).webp().toBuffer();
    return webpBuffer;
  } catch (error) {
    console.error("Error al convertir a WebP:", error);
    return null;
  }
}

const crearProductoConImagen = async (req, res) => {
  try {
    const { nombre, precio, stock, categoria } = req.body;
    const file = req.file;
    const precioVenta = calcularPrecioVenta(parseFloat(precio));

    if (!file) {
      return res.status(400).json({ error: "No se envió una imagen" });
    }

    const imageHash = calcularHashImagen(file.buffer);

    // Buscar si ya existe un producto con la misma imagen (basado en el hash)
    const productoExistenteConMismaImagen = await Producto.findOne({ imageHash: imageHash });

    if (productoExistenteConMismaImagen && productoExistenteConMismaImagen.image) {
      // Utilizar la URL de la imagen existente
      const newProduct = new Producto({
        nombre,
        precio: parseFloat(precio),
        precioVenta,
        stock: parseInt(stock),
        categoria,
        image: productoExistenteConMismaImagen.image,
        imageHash: imageHash // Guardar el hash también
      });
      await newProduct.save();
      return res.status(201).json(newProduct);
    }

    // Convertir a WebP
    const webpBuffer = await convertirAWebP(file.buffer);
    if (!webpBuffer) {
      return res.status(500).json({ error: "Error al convertir la imagen a WebP" });
    }
    const webpMimetype = 'image/webp';
    const webpOriginalname = `${file.originalname.split('.').slice(0, -1).join('.')}.webp`;

    // Si no existe, subir la nueva imagen WebP a Firebase
    const blob = bucket.file(`productos/${Date.now()}-${webpOriginalname}`);
    const blobStream = blob.createWriteStream({
      metadata: {
        contentType: webpMimetype
      }
    });

    blobStream.end(webpBuffer);

    blobStream.on("error", err => {
      console.error("Error al subir la imagen WebP:", err);
      return res.status(500).json({ error: "Error al subir la imagen WebP", message: err.message });
    });

    blobStream.on("finish", async () => {
      try {
        await blob.makePublic();
        const image = blob.publicUrl();

        const newProduct = new Producto({
          nombre,
          precio: parseFloat(precio),
          precioVenta,
          stock: parseInt(stock),
          categoria,
          image,
          imageHash: imageHash // Guardar el hash también
        });
        await newProduct.save();
        res.status(201).json(newProduct);
      } catch (err) {
        console.error("Error al guardar el producto:", err);
        res.status(500).json({ error: "Error al guardar el producto", message: err.message });
      }
    });
  } catch (err) {
    console.error("Error general:", err);
    res.status(500).json({ error: "Error al subir la imagen o guardar el producto", message: err.message });
  }
};

const obtenerProductos = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const pageSize = parseInt(req.query.pageSize) || 12;
    const searchTerm = req.query.search || '';
    const category = req.query.category || '';
    const mostrarSinStock = req.query.mostrarSinStock; // Nuevo parámetro

    const skip = (page - 1) * pageSize;
    let filter = { activo: true };

    if (searchTerm) {
      filter.nombre = { $regex: `^${searchTerm}`, $options: 'i' };
    }

    if (category) {
      filter.categoria = category;
    }

    if (req.query.mostrarSinStock === 'true') {
      filter.stock = 0;
    } else if (req.query.mostrarSinStock === 'false') {
      filter.stock = { $gt: 0 };
    }
    
    const productos = await Producto.find(filter)
      .sort({ nombre: 1 })
      .skip(skip)
      .limit(pageSize);

    const totalProductos = await Producto.countDocuments(filter);

    res.json({
      productos,
      totalProductos,
      page,
      pageSize,
      totalPages: Math.ceil(totalProductos / pageSize),
    });

  } catch (error) {
    console.error('Error al obtener productos:', error);
    res.status(500).json({ mensaje: 'Error al obtener productos', error: error.message });
  }
};

const obtenerProductoById = async (req, res) => {
  try {
    const { id } = req.params;
    const producto = await Producto.findById(id);
    res.json(producto);
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al obtener el producto', error });
  }
};

const crearProducto = async (req, res) => {
  try {
    const nuevo = new Producto(req.body);
    const productoGuardado = await nuevo.save();
    res.status(201).json(productoGuardado);
  } catch (error) {
    res.status(400).json({ mensaje: 'Error al guardar el producto', error });
  }
};

const crearMultiplesProductos = async (req, res) => {
  try {
    const productos = req.body;

    const sonValidos = productos.every(p => p.nombre && p.precio && p.stock && p.categoria);
    if (!sonValidos) {
      return res.status(400).json({ mensaje: 'Todos los productos deben tener nombre, precio, stock y categoría.' });
    }

    const resultado = await Producto.insertMany(productos);
    res.status(201).json(resultado);
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al guardar los productos', error });
  }
};


const eliminarProducto = async (req, res) => {
  try {
    const { id } = req.params;

    const productoEliminado = await Producto.findByIdAndUpdate(
      id,
      { activo: false },
      { new: true }
    );

    if (!productoEliminado) {
      return res.status(404).json({ mensaje: 'Producto no encontrado' });
    }

    res.json({
      mensaje: 'Producto marcado como eliminado',
      producto: productoEliminado,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ mensaje: 'Error al eliminar el producto', error });
  }
};

const editarProducto = async (req, res) => {
  try {
    const { id } = req.params;
    const cambios = {};

    if (req.body) {
      if (req.body.nombre !== undefined) cambios.nombre = req.body.nombre;
      if (req.body.precio !== undefined) {
        cambios.precio = parseFloat(req.body.precio); // Actualizar el precio de costo
        cambios.precioVenta = calcularPrecioVenta(parseFloat(req.body.precio)); // Calcular y actualizar el precio de venta
      }
      if (req.body.stock !== undefined) cambios.stock = req.body.stock;
      if (req.body.categoria !== undefined) cambios.categoria = req.body.categoria;
    }

    if (req.file) {
      const file = req.file;
      const imageHash = calcularHashImagen(file.buffer);

      // Buscar si ya existe un producto con la misma imagen (basado en el hash)
      const productoExistenteConMismaImagen = await Producto.findOne({ imageHash: imageHash });

      if (productoExistenteConMismaImagen && productoExistenteConMismaImagen.image) {
        cambios.image = productoExistenteConMismaImagen.image;
        cambios.imageHash = imageHash;
      } else {
        // Convertir a WebP
        const webpBuffer = await convertirAWebP(file.buffer);
        if (!webpBuffer) {
          return res.status(500).json({ error: "Error al convertir la imagen a WebP" });
        }
        const webpMimetype = 'image/webp';
        const webpOriginalname = `${file.originalname.split('.').slice(0, -1).join('.')}.webp`;

        // Si no existe, subir la nueva imagen WebP a Firebase
        const blob = bucket.file(`productos/${Date.now()}-${webpOriginalname}`);
        const blobStream = blob.createWriteStream({
          metadata: {
            contentType: webpMimetype,
          },
        });

        await new Promise((resolve, reject) => {
          blobStream.end(webpBuffer);

          blobStream.on("finish", async () => {
            try {
              await blob.makePublic();
              cambios.image = blob.publicUrl();
              cambios.imageHash = imageHash;
              resolve();
            } catch (err) {
              console.error("Error al hacer pública la imagen WebP:", err);
              reject(err);
            }
          });

          blobStream.on("error", (err) => {
            console.error("Error al subir la imagen WebP:", err);
            reject(err);
          });
        });
      }
    }

    if (Object.keys(cambios).length === 0) {
      return res.status(400).json({ mensaje: 'No se enviaron datos válidos para actualizar el producto' });
    }

    const productoActualizado = await Producto.findByIdAndUpdate(id, cambios, { new: true });

    if (!productoActualizado) {
      return res.status(404).json({ mensaje: 'Producto no encontrado' });
    }

    res.json({
      mensaje: 'Producto actualizado con éxito',
      producto: productoActualizado,
    });
  } catch (error) {
    console.error("Error al actualizar el producto:", error);
    res.status(500).json({ mensaje: 'Error al actualizar el producto', error: error.message });
  }
};

const obtenerCategorias = async (req, res) => {
  try {
    const categorias = await Producto.distinct('categoria', { activo: true });
    categorias.sort();
    res.json(categorias);

  } catch (error) {
    console.error('Error al obtener categorías:', error); // Log del error en el servidor
    res.status(500).json({ mensaje: 'Error al obtener categorías', error: error.message });
  }
};

const actualizarPrecios = async (req, res) => {
  try {
    const { productos } = req.body;
    const margenGanancia = 0.40; // 40%

    if (!productos || !Array.isArray(productos) || productos.length === 0) {
      return res.status(400).json({ error: 'Debe proporcionar una lista de productos para actualizar el precio de venta.' });
    }

    const productosActualizados = [];

    for (const item of productos) {
      const { idProducto } = item;

      const producto = await Producto.findById(idProducto);

      if (!producto) {
        return res.status(404).json({ error: `No se encontró el producto con ID ${idProducto}.` });
      }

      const precioCosto = producto.precio; // Usamos el campo 'precio' como costo
      const precioVenta = precioCosto * (1 + margenGanancia);

      producto.precioVenta = precioVenta;
      await producto.save();
      productosActualizados.push(producto);
    }

    res.status(200).json({ mensaje: 'Precios de venta actualizados con éxito.', productos: productosActualizados });

  } catch (error) {
    console.error('Error al actualizar los precios de venta:', error);
    res.status(500).json({ error: 'Ocurrió un error al actualizar los precios de venta.', message: error.message });
  }
};


const obtenerProductosStockCritico = async (req, res) => {
  try {
    const productosCriticos = await Producto.find({ activo: true, stock: { $lt: 10, $gt: 0 } })
      .select('nombre stock')
      .sort({ stock: 1 });
    res.json(productosCriticos);
  } catch (error) {
    console.error('Error al obtener productos con stock crítico:', error);
    res.status(500).json({ mensaje: 'Error al obtener productos con stock crítico.', error: error.message });
  }
};

const obtenerProductosStockCero = async (req, res) => {
  try {
    const productosSinStock = await Producto.find({ activo: true, stock: 0 })
      .select('nombre')
      .sort({ nombre: 1 });
    res.json(productosSinStock);
  } catch (error) {
    console.error('Error al obtener productos sin stock:', error);
    res.status(500).json({ mensaje: 'Error al obtener productos sin stock.', error: error.message });
  }
};

module.exports = {
  crearProductoConImagen,
  obtenerProductos,
  crearProducto,
  crearMultiplesProductos,
  eliminarProducto,
  editarProducto,
  obtenerProductoById,
  obtenerCategorias,
  actualizarPrecios,
  obtenerProductosStockCritico,
  obtenerProductosStockCero
};