const express = require("express");
const router = express.Router();
const pedidoController = require('../controllers/pedidoController');
const verifyToken = require('../middleware/verifyToken');

router.use(verifyToken);

router.get('/', pedidoController.getAllPedidos);
router.post('/', pedidoController.createPedido);
router.patch('/:id/recibido', pedidoController.markPedidoRecibido);
router.get('/pendientes', pedidoController.getPedidosPendientes);
router.get('/recibidos', pedidoController.getPedidosRecibidos);
router.get('/cancelados', pedidoController.getPedidosCancelados);
router.get('/proveedor/:proveedorId', pedidoController.getPedidosPorProveedor);
router.get('/top-proveedores', pedidoController.getTopProveedoresFrecuentes);
router.patch('/:id/cancelar', pedidoController.markPedidoCancelado);


module.exports = router;