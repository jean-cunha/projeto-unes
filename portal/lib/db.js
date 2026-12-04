// Conexão com o PostgreSQL (Supabase). A string de conexão vem da variável DATABASE_URL.
const { Pool, types } = require("pg");

// DATE vira texto "AAAA-MM-DD" (sem fuso) e NUMERIC vira número, como a API Java devolvia.
types.setTypeParser(1082, (v) => v);
types.setTypeParser(1700, (v) => (v === null ? null : parseFloat(v)));
types.setTypeParser(20, (v) => (v === null ? null : parseInt(v, 10))); // COUNT() / BIGINT

let pool;
function getPool() {
  if (!pool) {
    if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL não configurada");
    const local = process.env.PGSSL === "disable";
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: local ? false : { rejectUnauthorized: false }, // Supabase exige SSL
      max: 1, // função serverless: uma conexão por instância
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 8000,
    });
    pool.on("error", (e) => console.error("[pg] erro no pool:", e.message));
  }
  return pool;
}

const query = (sql, params) => getPool().query(sql, params);
module.exports = { query };
