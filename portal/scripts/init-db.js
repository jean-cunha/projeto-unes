// Cria as tabelas e carrega os dados de teste no banco apontado por DATABASE_URL.
//   DATABASE_URL="postgresql://..." node scripts/init-db.js           (tabelas + dados de teste)
//   DATABASE_URL="postgresql://..." node scripts/init-db.js --so-esquema
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");

(async () => {
  if (!process.env.DATABASE_URL) { console.error("Defina DATABASE_URL."); process.exit(1); }
  const c = new Client({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.PGSSL === "disable" ? false : { rejectUnauthorized: false },
  });
  await c.connect();
  const arquivos = ["schema.sql"].concat(process.argv.includes("--so-esquema") ? [] : ["dados_teste.sql"]);
  for (const a of arquivos) {
    await c.query(fs.readFileSync(path.join(__dirname, "..", "banco", a), "utf8"));
    console.log("ok:", a);
  }
  await c.end();
})().catch((e) => { console.error("Falhou:", e.message); process.exit(1); });
