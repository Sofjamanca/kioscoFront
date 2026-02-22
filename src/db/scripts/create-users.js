const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const Usuario = require('../../models/Usuario'); // Ajusta la ruta según tu estructura

// Configuración de conexión a MongoDB
const conectarDB = async () => {
  try {
    await mongoose.connect('mongodb://localhost:27017/kioscoDB', {
      useNewUrlParser: true,
      useUnifiedTopology: true
    });
    console.log('Conectado a MongoDB');
  } catch (error) {
    console.error('Error conectando a MongoDB:', error);
    process.exit(1);
  }
};

// Función para crear usuarios iniciales
const crearUsuarios = async () => {
  try {
    // Verificar si ya existen usuarios
    const usuariosExistentes = await Usuario.countDocuments();
    if (usuariosExistentes > 0) {
      console.log('Ya existen usuarios en la base de datos');
      return;
    }

    // Hashear passwords
    const saltRounds = 10;
    const adminPassword = await bcrypt.hash('admin123', saltRounds);
    const empleadoPassword = await bcrypt.hash('empleado123', saltRounds);

    // Crear usuario admin
    const admin = new Usuario({
      username: 'admin',
      password: adminPassword,
      rol: 'admin'
    });

    // Crear usuario empleado
    const empleado = new Usuario({
      username: 'empleado',
      password: empleadoPassword,
      rol: 'empleado'
    });

    // Guardar en la base de datos
    await admin.save();
    await empleado.save();

    console.log('Usuarios creados exitosamente:');
    console.log('- Admin: username="admin", password="admin123"');
    console.log('- Empleado: username="empleado", password="empleado123"');

  } catch (error) {
    console.error('Error creando usuarios:', error);
  }
};

// Ejecutar el script
const main = async () => {
  await conectarDB();
  await crearUsuarios();
  mongoose.connection.close();
  console.log('Script completado');
};

// Ejecutar si el archivo se ejecuta directamente
if (require.main === module) {
  main();
}

module.exports = { crearUsuarios };