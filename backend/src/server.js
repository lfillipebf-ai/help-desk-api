const express = require("express");
const cors = require("cors");
const ticketRoutes = require("./routes/ticketRoutes");

const app = express();
const configuredPort = Number(process.env.PORT ?? 3000);
const PORT = Number.isInteger(configuredPort) && configuredPort >= 1 && configuredPort <= 65535
  ? configuredPort
  : 3000;
const allowedOrigins = (process.env.FRONTEND_ORIGIN || "http://localhost:5173")
  .split(",")
  .map(origin => origin.trim())
  .filter(Boolean);

app.disable("x-powered-by");
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Cache-Control", "no-store");
  next();
});
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error("Origem não permitida pelo CORS."));
  },
  maxAge: 600
}));
app.use(express.json({ limit: "20kb" }));

app.get("/", (req, res) => {
  res.json({ name: "Help Desk API", status: "online" });
});

app.use("/api/tickets", ticketRoutes);

app.use((req, res) => {
  res.status(404).json({ error: "Rota não encontrada." });
});

app.use((error, req, res, next) => {
  if (error instanceof SyntaxError && error.status === 400 && "body" in error) {
    return res.status(400).json({ error: "O corpo da requisição contém JSON inválido." });
  }
  if (error.type === "entity.too.large") {
    return res.status(413).json({ error: "O corpo da requisição excede o limite de 20 KB." });
  }
  if (error.message === "Origem não permitida pelo CORS.") {
    return res.status(403).json({ error: error.message });
  }
  console.error(error);
  return res.status(500).json({ error: "Erro interno do servidor." });
});

if (require.main === module) {
  const server = app.listen(PORT, () => {
    console.log(`Help Desk API rodando na porta ${PORT}`);
  });

  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.on(signal, () => {
      server.close(() => {
        const { close } = require("./database");
        close().then(
          () => process.exit(0),
          error => {
            console.error("Erro ao fechar o banco de dados:", error);
            process.exit(1);
          }
        );
      });
    });
  }
}

module.exports = app;
