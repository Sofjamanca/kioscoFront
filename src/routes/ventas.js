const express = require('express');
const router = express.Router();
const ventaController = require('../controllers/ventaController'); // Asumiendo que guardaste el controlador en 'controllers/ventasController.js'
const verifyToken = require('../middleware/verifyToken');

router.use(verifyToken);

router.post('/', ventaController.makeASale);
router.put('/:id/estado', ventaController.updateStatus);
router.get('/:id', ventaController.getSaleById);
router.get('/', ventaController.getSales);
router.get('/stats/monthly', ventaController.getMonthlySalesStats);
router.get('/sales/product-stats', ventaController.getProductSalesStats);
router.get('/sales/stats/dia-menos-ventas', ventaController.getDiaMenosVentas);
router.get('/sales/stats/producto-mas-vendido/:dia', ventaController.getProductoMasVendidoPorDia);

module.exports = router;