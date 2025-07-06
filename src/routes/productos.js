const express = require("express");
const router = express.Router();
const productoController = require('../controllers/productoController');
const Producto = require('../models/Producto');
const upload = require('../middleware/upload')
const verifyToken = require('../middleware/verifyToken');

router.use(verifyToken);

router.post('/crearImg', upload.single('file'), productoController.crearProductoConImagen);
router.get('/categorias', productoController.obtenerCategorias);
router.get('/stock-critico', productoController.obtenerProductosStockCritico);
router.get('/stock-cero', productoController.obtenerProductosStockCero);
router.get('/:id', productoController.obtenerProductoById);
router.get('/', productoController.obtenerProductos);
router.post('/productos/crear', productoController.crearProducto);
router.post('/productos/multiples', productoController.crearMultiplesProductos);
router.delete('/:id', productoController.eliminarProducto);
router.put('/:id', upload.single('file'), productoController.editarProducto);
router.post('/actualizarPrecioVenta', productoController.actualizarPrecios);

module.exports = router;