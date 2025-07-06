const Venta = require('../models/Venta');
const Producto = require('../models/Producto');

const makeASale = async (req, res) => {
  try {
    const { items, descuento, metodoPago, notas, estado } = req.body;

    if (!items || items.length === 0) {
      return res.status(400).json({ mensaje: 'La venta debe contener al menos un item.' });
    }

    let subtotal = 0;
    const itemsConTotal = [];
    const productosAActualizarStock = [];

    for (const item of items) {
      const productoEncontrado = await Producto.findById(item.producto);
      if (!productoEncontrado) {
        return res.status(404).json({ mensaje: `Producto no encontrado con ID: ${item.producto}` });
      }

      if (productoEncontrado.stock < item.cantidad) {
        return res.status(400).json({
          mensaje: `Stock insuficiente para el producto: ${productoEncontrado.nombre}. Stock disponible: ${productoEncontrado.stock}, cantidad requerida: ${item.cantidad}`
        });
      }

      const totalItem = item.cantidad * item.precioUnitario;
      subtotal += totalItem;
      itemsConTotal.push({ ...item, totalItem });

      productosAActualizarStock.push({
        productoId: item.producto,
        cantidadVendida: item.cantidad
      });
    }

    const total = subtotal - (descuento || 0);

    const nuevaVenta = new Venta({
      estado: estado || 'Pendiente',
      items: itemsConTotal,
      subtotal,
      descuento,
      total,
      metodoPago,
      notas,
      stockDescontado: false
    });

    const ventaGuardada = await nuevaVenta.save();

    if (ventaGuardada.estado === 'Completada') {
      for (const item of itemsConTotal) {
        const producto = await Producto.findById(item.producto);
        producto.stock -= item.cantidad;
        await producto.save();
      }
      ventaGuardada.stockDescontado = true;
      await ventaGuardada.save();
    }

    res.status(201).json(ventaGuardada);
  } catch (error) {
    console.error('Error al crear la venta:', error);
    res.status(500).json({ mensaje: 'Error al crear la venta.', error: error.message });
  }
};

const updateStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { estado } = req.body;

    if (!['Pendiente', 'Completada', 'Cancelada', 'Devuelta', 'En Espera'].includes(estado)) {
      return res.status(400).json({ mensaje: 'Estado de venta inválido.' });
    }

    const venta = await Venta.findById(id).populate('items.producto');

    if (!venta) {
      return res.status(404).json({ mensaje: 'Venta no encontrada.' });
    }

    const estadoAnterior = venta.estado;

    if (estadoAnterior === 'Completada' && (estado === 'Pendiente' || estado === 'En Espera')) {
      return res.status(400).json({ mensaje: 'No se puede volver a Pendiente o En Espera desde una venta Completada.' });
    }

    if ((estadoAnterior === 'Cancelada' || estadoAnterior === 'Devuelta') && estado === 'Completada') {
      return res.status(400).json({ mensaje: 'No se puede cambiar directamente el estado de una venta cancelada o devuelta a completada. Por favor, crea una nueva venta si es necesario.' });
    }

    if ((estadoAnterior === 'Pendiente' || estadoAnterior === 'En Espera') && estado === 'Completada' && !venta.stockDescontado) {
      for (const item of venta.items) {
        if (item.producto.stock < item.cantidad) {
          return res.status(400).json({
            mensaje: `No hay suficiente stock para "${item.producto.nombre}". Disponible: ${item.producto.stock}, Requiere: ${item.cantidad}`,
          });
        }
        item.producto.stock -= item.cantidad;
        await item.producto.save();
      }
      venta.stockDescontado = true;
    }

    if (estadoAnterior === 'Completada' && (estado === 'Cancelada' || estado === 'Devuelta') && venta.stockDescontado) {
      for (const item of venta.items) {
        const producto = await Producto.findById(item.producto);
        if (producto) {
          producto.stock += item.cantidad;
          await producto.save();
        }
      }
      venta.stockDescontado = false;
    }

    venta.estado = estado;
    const ventaActualizada = await venta.save();
    res.json(ventaActualizada);

  } catch (error) {
    console.error('Error al actualizar el estado de la venta y el stock:', error);
    res.status(500).json({ mensaje: 'Error al actualizar el estado de la venta y el stock.', error: error.message });
  }
};

const getSaleById = async (req, res) => {
  try {
    const { id } = req.params;
    const venta = await Venta.findById(id).populate('items.producto');

    if (!venta) {
      return res.status(404).json({ mensaje: 'Venta no encontrada.' });
    }

    res.json(venta);
  } catch (error) {
    console.error('Error al obtener la venta:', error);
    res.status(500).json({ mensaje: 'Error al obtener la venta.', error: error.message });
  }
};

const getSales = async (req, res) => {
  try {
    const { page = 1, limit = 10, fechaInicio, fechaFin, estado, metodoPago, montoMinimo, montoMaximo } = req.query;
    const skip = (page - 1) * limit;
    const query = {};

    // Fecha al inicio del día en zona horaria local (GMT-3) 
    const getStartOfDayUTC = (dateString) => {
      const localDate = new Date(`${dateString}T00:00:00-03:00`);
      return localDate.toISOString(); // Convierto a UTC
    };

    const getEndOfDayUTC = (dateString) => {
      const localDate = new Date(`${dateString}T23:59:59.999-03:00`);
      return localDate.toISOString();
    };

    // Filtrado por rango de fechas
    if (fechaInicio && fechaFin) {
      query.fecha = {
        $gte: getStartOfDayUTC(fechaInicio),
        $lte: getEndOfDayUTC(fechaFin)
      };
    }

    if (estado) {
      query.estado = estado;
    }
    if (metodoPago) {
      query.metodoPago = metodoPago;
    }
    if (montoMinimo) {
      query.total = { ...query.total, $gte: parseFloat(montoMinimo) };
    }
    if (montoMaximo) {
      query.total = { ...query.total, $lte: parseFloat(montoMaximo) };
    }

    const ventas = await Venta.find(query)
      .skip(skip)
      .limit(parseInt(limit))
      .populate('items.producto')
      .sort({ fecha: -1 });
    const totalVentas = await Venta.countDocuments(query);
    const totalPages = Math.ceil(totalVentas / limit);

    res.json({
      total: totalVentas,
      totalPages: totalPages,
      currentPage: parseInt(page),
      ventas: ventas
    });
  } catch (error) {
    console.error('Error al obtener las ventas paginadas:', error);
    res.status(500).json({ mensaje: 'Error al obtener las ventas.', error: error.message });
  }
};

const getProductSalesStats = async (req, res) => {
  try {
    // 1. Modificar la población para incluir 'image'
    const ventas = await Venta.find().populate({
      path: 'items.producto',
      select: 'nombre image' // Select specific fields: nombre and image
    });

    // 2. Modificar la consulta para obtener 'image' en allProductos
    const allProductos = await Producto.find({ activo: true }).select('nombre image'); // Also select 'image' here
    const productSales = {};

    ventas.forEach(venta => {
      venta.items.forEach(item => {
        const productId = item.producto._id;
        const productName = item.producto.nombre;
        const productImage = item.producto.image; // Get the image here (using 'image' field)
        const quantity = item.cantidad;

        if (!productSales[productId]) {
          // Include image in the productSales object
          productSales[productId] = { _id: productId, nombre: productName, image: productImage, cantidadVendida: 0 };
        }
        productSales[productId].cantidadVendida += quantity;
      });
    });

    const productSalesArray = Object.values(productSales);
    const soldProductIds = new Set(productSalesArray.map(p => p._id.toString()));

    const productosNuncaVendidos = allProductos
      .filter(producto => !soldProductIds.has(producto._id.toString()))
      .map(producto => ({
        _id: producto._id,
        nombre: producto.nombre,
        image: producto.image, // Include image for never sold products
        cantidadVendida: 0
      }));

    const allProductsWithSalesInfo = allProductos.map(producto => {
      const saleInfo = productSales[producto._id];
      return {
        _id: producto._id,
        nombre: producto.nombre,
        image: producto.image, // Include image here
        cantidadVendida: saleInfo ? saleInfo.cantidadVendida : 0
      };
    });

    const productosMasVendidos = [...allProductsWithSalesInfo]
      .filter(p => p.cantidadVendida > 0)
      .sort((a, b) => b.cantidadVendida - a.cantidadVendida);

    const productosMenosVendidos = [...allProductsWithSalesInfo]
      .filter(p => p.cantidadVendida > 0)
      .sort((a, b) => a.cantidadVendida - b.cantidadVendida);

    res.json({
      productosMasVendidos: productosMasVendidos.slice(0, 10),
      productosMenosVendidos: productosMenosVendidos.slice(0, 10),
      productosNuncaVendidos: productosNuncaVendidos // You might want to slice this too if it can be a large list
    });

  } catch (error) {
    console.error('Error al obtener las estadísticas de ventas de productos (incluyendo no vendidos):', error);
    res.status(500).json({ mensaje: 'Error al obtener las estadísticas de ventas de productos.', error: error.message });
  }
};

const getDiaMenosVentas = async (req, res) => {
  try {
    const ventas = await Venta.find();
    const ventasPorDia = {
      Domingo: 0,
      Lunes: 0,
      Martes: 0,
      Miércoles: 0,
      Jueves: 0,
      Viernes: 0,
      Sábado: 0
    };

    // Mapear ventas por día de la semana
    ventas.forEach(venta => {
      const diaSemana = venta.fecha.getDay(); // 0 = Domingo
      const nombreDia = Object.keys(ventasPorDia)[diaSemana];
      ventasPorDia[nombreDia]++;
    });

    // Encontrar el día con menos ventas
    let diaMenosVentas = null;
    let cantidadMinima = Infinity;

    for (const dia in ventasPorDia) {
      if (ventasPorDia[dia] < cantidadMinima) {
        cantidadMinima = ventasPorDia[dia];
        diaMenosVentas = dia;
      }
    }

    // Enviar todo para usar en el gráfico
    res.json({
      diaMenosVentas,
      cantidad: cantidadMinima,
      ventasPorDia
    });

  } catch (error) {
    console.error('Error al obtener el día con menos ventas:', error);
    res.status(500).json({ mensaje: 'Error al obtener el día con menos ventas.', error: error.message });
  }
};


const getProductoMasVendidoPorDia = async (req, res) => {
  try {
    const { dia } = req.params;
    const diasSemana = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    const capitalizedDia = dia.charAt(0).toUpperCase() + dia.slice(1);
    const indiceDia = diasSemana.indexOf(capitalizedDia);

    if (indiceDia === -1) {
      return res.status(400).json({ mensaje: 'Día de la semana inválido.' });
    }

    const resultadoAgregacion = await Venta.aggregate([
      {
        $lookup: {
          from: 'productos',
          localField: 'items.producto',
          foreignField: '_id',
          as: 'productoInfo'
        }
      },
      {
        $unwind: '$items'
      },
      {
        $match: {
          $expr: { $eq: [{ $dayOfWeek: '$fecha' }, indiceDia + 1] } // $dayOfWeek devuelve 1 para Domingo, ..., 7 para Sábado
        }
      },
      {
        $group: {
          _id: '$items.producto',
          nombre: { $first: '$productoInfo.nombre' },
          cantidadVendida: { $sum: '$items.cantidad' }
        }
      },
      {
        $sort: { cantidadVendida: -1 }
      },
      {
        $limit: 1
      }
    ]);

    if (resultadoAgregacion.length > 0) {
      const productoMasVendido = resultadoAgregacion[0].nombre[0];
      const cantidad = resultadoAgregacion[0].cantidadVendida;
      res.json({ dia, productoMasVendido, cantidad });
    } else {
      res.json({ dia, productoMasVendido: null, cantidad: 0 });
    }

  } catch (error) {
    console.error(`Error al obtener el producto más vendido históricamente los ${dia} (agregación):`, error);
    res.status(500).json({ mensaje: `Error al obtener el producto más vendido históricamente los ${dia}.`, error: error.message });
  }
};

const getMonthlySalesStats = async (req, res) => {
  try {
    const { year } = req.query; // Puedes pasar el año como parámetro de consulta
    const currentYear = year ? parseInt(year) : new Date().getFullYear();

    const startDate = new Date(currentYear, 0, 1); // 1 de enero del año especificado
    const endDate = new Date(currentYear + 1, 0, 1); // 1 de enero del año siguiente

    const sales = await Venta.find({
      fecha: {
        $gte: startDate,
        $lt: endDate
      },
      estado: 'Completada' // Solo ventas completadas
    });

    const monthlySales = {}; // Para almacenar el total de ventas por mes
    const monthlySaleCounts = {}; // Para almacenar la cantidad de ventas por mes

    // Inicializar los meses para asegurar que todos aparezcan, incluso si no hay ventas
    for (let i = 0; i < 12; i++) {
      const monthName = new Date(currentYear, i, 1).toLocaleString('es-ES', { month: 'long' });
      monthlySales[monthName] = 0;
      monthlySaleCounts[monthName] = 0;
    }

    sales.forEach(sale => {
      const month = sale.fecha.getMonth(); // 0 para Enero, 1 para Febrero, etc.
      const monthName = new Date(currentYear, month, 1).toLocaleString('es-ES', { month: 'long' });
      monthlySales[monthName] += sale.total;
      monthlySaleCounts[monthName]++;
    });

    // Convertir a un formato de array para facilitar el uso en el frontend
    const salesData = Object.keys(monthlySales).map(month => ({
      mes: month.charAt(0).toUpperCase() + month.slice(1), // Capitalizar el nombre del mes
      totalVentas: parseFloat(monthlySales[month].toFixed(2)),
      cantidadVentas: monthlySaleCounts[month]
    }));

    res.json({
      year: currentYear,
      monthlySales: salesData
    });

  } catch (error) {
    console.error('Error al obtener las estadísticas de ventas mensuales:', error);
    res.status(500).json({ mensaje: 'Error al obtener las estadísticas de ventas mensuales.', error: error.message });
  }
};


module.exports = {
  makeASale,
  updateStatus,
  getSaleById,
  getSales,
  getProductSalesStats,
  getDiaMenosVentas,
  getProductoMasVendidoPorDia,
  getMonthlySalesStats
}    
