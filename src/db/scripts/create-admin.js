const mongoose = require("mongoose");
const bcrypt = require("bcrypt");

const User = require('../../models/Usuario');

mongoose.connect("mongodb://localhost:27017/kioscoDB", {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});

const crearUsuarioAdmin = async () => {
  try {
    const hashedPassword = await bcrypt.hash("admin123", 10); // Cambiá la contraseña si querés

    const nuevoAdmin = new User({
      username: "admin",
      password: hashedPassword,
    });

    await nuevoAdmin.save();
    console.log("✅ Usuario administrador creado correctamente.");
  } catch (error) {
    console.error("❌ Error creando el admin:", error);
  } finally {
    mongoose.disconnect();
  }
};

crearUsuarioAdmin();
