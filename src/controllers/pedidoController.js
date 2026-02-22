const Pedido = require('../models/Pedido');
const Producto = require('../models/Producto');

const getAllPedidos = async (req, res) => {
    try {
      const pedidos = await Pedido.find().populate('proveedorId', 'nombre');
      res.json(pedidos);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  };
  
  const createPedido = async (req, res) => {
    const { proveedorId, fechaEntregaEsperada, items, observaciones } = req.body;
  
    try {
      const pedidoItems = [];
      for (const item of items) {
        const producto = await Producto.findById(item.productoId);
        if (!producto) {
          return res.status(400).json({ message: `Producto con ID ${item.productoId} no encontrado.` });
        }
        pedidoItems.push({
          productoId: item.productoId,
          nombre: producto.nombre,
          cantidad: item.cantidad,
        });
      }
  
      const nuevoPedido = new Pedido({
        proveedorId,
        fechaEntregaEsperada,
        items: pedidoItems,
        observaciones,
      });
  
      const pedidoGuardado = await nuevoPedido.save();
      res.status(201).json(pedidoGuardado);
    } catch (error) {
      res.status(400).json({ message: error.message });
    }
  };
  
  const markPedidoRecibido = async (req, res) => {
    const { id } = req.params;
  
    try {
      const pedido = await Pedido.findById(id);
      if (!pedido || pedido.estado === 'recibido') {
        return res.status(404).json({ message: 'Pedido no encontrado o ya recibido.' });
      }
  
      for (const item of pedido.items) {
        const producto = await Producto.findById(item.productoId);
        if (producto) {
          producto.stock += item.cantidad;
          await producto.save();
        } else {
          console.warn(`Producto con ID ${item.productoId} no encontrado.`);
        }
      }
  
      pedido.estado = 'recibido';
      pedido.fechaRecepcion = new Date();
      await pedido.save();
  
      res.json({ message: 'Pedido marcado como recibido y stock actualizado.' });
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  };

  const markPedidoCancelado = async (req, res) => {
    const { id } = req.params;
  
    try {
      const pedido = await Pedido.findById(id);
      if (!pedido || pedido.estado === 'cancelado') {
        return res.status(404).json({ message: 'Pedido no encontrado o ya cancelado.' });
      }
  
      pedido.estado = 'cancelado';
      pedido.fechaCancelacion = new Date();
      await pedido.save();
  
      res.json({ message: `Pedido con ID ${id} marcado como cancelado.` });
    } catch (error) {
      console.error(`Error al cancelar el pedido con ID ${id}:`, error);
      res.status(500).json({ message: 'Error al cancelar el pedido.' });
    }
  };

  
  const getPedidosPendientes = async (req, res) => {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 6;
    const skip = (page - 1) * limit;
    const paginate = req.query.paginate === 'true'; // Nuevo parámetro

    try {
        let total, pedidos;
        if (paginate) {
            [total, pedidos] = await Promise.all([
                Pedido.countDocuments({ estado: 'pendiente' }),
                Pedido.find({ estado: 'pendiente' })
                    .populate('proveedorId', 'nombre')
                    .sort({ fechaEntregaEsperada: 1 })
                    .skip(skip)
                    .limit(limit)
            ]);
            res.json({ total, page, totalPages: Math.ceil(total / limit), pedidos });
        } else {
            [total, pedidos] = await Promise.all([
                Pedido.countDocuments({ estado: 'pendiente' }),
                Pedido.find({ estado: 'pendiente' })
                    .populate('proveedorId', 'nombre')
                    .sort({ fechaEntregaEsperada: 1 })
                    .skip(skip)
                    .limit(limit)
            ]);
            res.json({ total, page, totalPages: Math.ceil(total / limit), pedidos });
        }
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};
  
  const getPedidosRecibidos = async (req, res) => {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 6;
    const skip = (page - 1) * limit;
  
    try {
      const [total, pedidos] = await Promise.all([
        Pedido.countDocuments({ estado: 'recibido' }),
        Pedido.find({ estado: 'recibido' })
          .populate('proveedorId', 'nombre')
          .sort({ createdAt: -1 }) // Ordena por createdAt descendente
          .skip(skip)
          .limit(limit)
      ]);
      res.json({
        total,
        page,
        totalPages: Math.ceil(total / limit),
        pedidos,
      });
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  };
  
  const getPedidosCancelados = async (req, res) => {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 6;
    const skip = (page - 1) * limit;
  
    try {
      const [total, pedidos] = await Promise.all([
        Pedido.countDocuments({ estado: 'cancelado' }),
        Pedido.find({ estado: 'cancelado' })
          .populate('proveedorId', 'nombre')
          .sort({ fechaCancelacion: -1 }) // Ordena por createdAt descendente (opcional para cancelados también)
          .skip(skip)
          .limit(limit)
      ]);
      res.json({
        total,
        page,
        totalPages: Math.ceil(total / limit),
        pedidos,
      });
    } catch (error) {
      console.error('Error al obtener pedidos cancelados:', error);
      res.status(500).json({ message: error.message });
    }
  };
  
  
  
  const getPedidosPorProveedor = async (req, res) => {
    const { proveedorId } = req.params;
    try {
      const pedidos = await Pedido.find({ proveedorId: proveedorId })
        .populate('proveedorId', 'nombre')
        .populate('items.productoId', 'nombre'); // Opcional: popular también los detalles del producto en los items
      res.json(pedidos);
    } catch (error) {
      console.error("Error al obtener pedidos por proveedor:", error);
      res.status(500).json({ message: 'Error al obtener los pedidos del proveedor.' });
    }
  };

  const getTopProveedoresFrecuentes = async (req, res) => {
    try {
      const pedidosAgrupados = await Pedido.aggregate([
        {
          $group: {
            _id: '$proveedorId',
            cantidadPedidos: { $sum: 1 },
          },
        },
        {
          $sort: { cantidadPedidos: -1 },
        },
        {
          $limit: 3,
        },
        {
          $lookup: {
            from: 'proveedors', // Asegúrate de que este sea el nombre de tu colección de proveedores
            localField: '_id',
            foreignField: '_id',
            as: 'proveedor',
          },
        },
        {
          $unwind: '$proveedor',
        },
        {
          $project: {
            _id: 0,
            nombre: '$proveedor.nombre',
            cantidadPedidos: 1,
          },
        },
      ]);
  
      res.json(pedidosAgrupados);
    } catch (error) {
      console.error('Error al obtener los proveedores más frecuentes:', error);
      res.status(500).json({ message: 'Error al obtener los proveedores más frecuentes.' });
    }
  };

  
  module.exports = {
    getAllPedidos,
    createPedido,
    markPedidoRecibido,
    markPedidoCancelado,
    getPedidosPendientes,
    getPedidosRecibidos,
    getPedidosCancelados,
    getPedidosPorProveedor,
    getTopProveedoresFrecuentes
  };