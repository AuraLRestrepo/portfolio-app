// Carga .env si existe y valida las variables necesarias para hablar con MongoDB.
export function loadEnv() {
  try { process.loadEnvFile(); } catch { /* sin .env */ }
  if (!process.env.MONGODB_URI) {
    console.error('Falta MONGODB_URI. Copia .env.example a .env y pega tu cadena de conexión de Atlas.');
    process.exit(1);
  }
}
