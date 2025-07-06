const Proveedor = require('../models/Proveedor');
const Pedido = require('../models/Pedido');


const obtenerProveedorById = async (req, res) => {
  try {
    const { id } = req.params;
    const proveedor = await Proveedor.findById(id);
    res.json(proveedor);
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al obtener el proveedor', error });
  }
};

const obtenerProveedores = async (req, res) => {
  const { page = 1, pageSize = 10, search = '' } = req.query;
  const limit = parseInt(pageSize);
  const skip = (page - 1) * limit;

  try {
    const query = { activo: true };
    if (search) {
      query.nombre = { $regex: search, $options: 'i' }; // Búsqueda insensible a mayúsculas y minúsculas
    }

    const totalProveedores = await Proveedor.countDocuments(query);
    const proveedores = await Proveedor.find(query)
      .limit(limit)
      .skip(skip)
      .sort({ nombre: 1 }); // Opcional: ordenar por nombre

    res.json({
      proveedores,
      totalProveedores,
      page: parseInt(page),
      pageSize: limit,
      totalPages: Math.ceil(totalProveedores / limit),
    });
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al obtener los proveedores', error });
  }
};

const crearProveedor = async (req, res) => {
  try {
    const nuevoProveedor = new Proveedor(req.body);
    const proveedorGuardado = await nuevoProveedor.save();
    res.status(201).json(proveedorGuardado);
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al crear el proveedor', error });
  }
};

const eliminarProveedor = async (req, res) => {
  try {
    const { id } = req.params;
    const proveedorActualizado = await Proveedor.findByIdAndUpdate(
      id,
      { activo: false },
      { new: true }
    );
    if (proveedorActualizado) {
      res.json({ mensaje: 'Proveedor desactivado correctamente' });
    } else {
      res.status(404).json({ mensaje: 'Proveedor no encontrado' });
    }
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al desactivar el proveedor', error });
  }
};

const editarProveedor = async (req, res) => {
  try {
    const { id } = req.params;
    const proveedorActualizado = await Proveedor.findByIdAndUpdate(id, req.body, { new: true });
    if (proveedorActualizado) {
      res.json(proveedorActualizado);
    } else {
      res.status(404).json({ mensaje: 'Proveedor no encontrado' });
    }
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al editar el proveedor', error });
  }
};

const obtenerTiempoPromedioEntregaPorProveedor = async (req, res) => {
  try {
    const resultados = await Pedido.aggregate([
      {
        $match: {
          fechaRecepcion: { $ne: null }, // solo los que se recibieron
        }
      },
      {
        $project: {
          proveedorId: 1,
          diasEntrega: {
            $divide: [
              { $subtract: ["$fechaRecepcion", "$fechaPedido"] },
              1000 * 60 * 60 * 24 // ms -> días
            ]
          }
        }
      },
      {
        $group: {
          _id: "$proveedorId",
          promedioDiasEntrega: { $avg: "$diasEntrega" },
          totalPedidos: { $sum: 1 }
        }
      },
      {
        $lookup: {
          from: "proveedors", // nombre de la colección de proveedores en la base de datos
          localField: "_id",
          foreignField: "_id",
          as: "proveedor"
        }
      },
      { $unwind: "$proveedor" },
      {
        $project: {
          proveedor: "$proveedor.nombre",
          promedioDiasEntrega: { $round: ["$promedioDiasEntrega", 2] },
          totalPedidos: 1
        }
      },
      { $sort: { promedioDiasEntrega: 1 } }
    ]);

    res.json(resultados);
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al calcular el tiempo promedio de entrega', error });
  }
};


module.exports = {
  obtenerProveedorById,
  obtenerProveedores,
  crearProveedor,
  eliminarProveedor,
  editarProveedor,
  obtenerTiempoPromedioEntregaPorProveedor
};