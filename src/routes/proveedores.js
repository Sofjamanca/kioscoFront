const express = require("express");
const router = express.Router();
const proveedorController = require('../controllers/proveedorController');
const verifyToken = require('../middleware/verifyToken');

router.use(verifyToken);

router.get('/:id', proveedorController.obtenerProveedorById);
router.get('/', proveedorController.obtenerProveedores);
router.post('/crear', proveedorController.crearProveedor);
router.delete('/:id', proveedorController.eliminarProveedor);
router.put('/:id', proveedorController.editarProveedor);
router.get('/stats/promedio-entrega', proveedorController.obtenerTiempoPromedioEntregaPorProveedor)

module.exports = router;