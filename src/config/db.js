const dns = require('dns');
const mongoose = require('mongoose');

// Algunas redes de Windows tienen un DNS que rechaza las consultas SRV/TXT que
// necesita mongodb+srv:// (querySrv ECONNREFUSED). Si pasa, reintentamos usando
// estos servidores. Se pueden cambiar con DNS_SERVERS=1.1.1.1,8.8.8.8 en el .env
const FALLBACK_DNS = (process.env.DNS_SERVERS || '8.8.8.8,1.1.1.1')
  .split(',')
  .map((server) => server.trim())
  .filter(Boolean);

const isDnsLookupError = (error) =>
  error.syscall === 'querySrv' || ['ECONNREFUSED', 'ETIMEOUT', 'ENOTFOUND'].includes(error.code);

const connectDB = async () => {
  const options = { dbName: process.env.DB_NAME };

  try {
    await mongoose.connect(process.env.MONGODB_URI, options);
  } catch (error) {
    // Solo reintentamos si el fallo fue resolviendo el nombre (DNS), no por credenciales o red
    if (mongoose.connection.readyState !== 0 || !isDnsLookupError(error)) throw error;

    dns.setServers(FALLBACK_DNS);
    console.warn(
      `El DNS del sistema no resolvió el cluster (${error.code}); reintentando con ${FALLBACK_DNS.join(', ')}`
    );
    await mongoose.connect(process.env.MONGODB_URI, options);
  }

  console.log(`MongoDB conectado a la base: ${mongoose.connection.name}`);
};

module.exports = connectDB;
