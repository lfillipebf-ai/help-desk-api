const { run, close } = require("./database");

async function seed() {
  const examples = [
    ["Computador não liga", "O equipamento não apresenta sinal ao pressionar o botão de energia.", "Ana Souza", "Hardware", "Urgente"],
    ["Acesso ao sistema", "Solicitante não consegue entrar no sistema interno.", "Carlos Lima", "Acesso", "Alta"],
    ["Instalação de software", "Necessário instalar uma ferramenta de trabalho.", "Marina Costa", "Software", "Média"],
    ["Dúvida sobre impressora", "Impressora aparece offline na estação.", "João Pedro", "Periféricos", "Baixa"]
  ];

  for (const item of examples) {
    await run(
      `INSERT INTO tickets (title, description, requester, category, priority)
       SELECT ?, ?, ?, ?, ?
       WHERE NOT EXISTS (
         SELECT 1 FROM tickets WHERE title = ? AND requester = ?
       )`,
      [...item, item[0], item[2]]
    );
  }
  console.log("Dados de demonstração adicionados sem apagar chamados existentes.");
}

seed()
  .catch(error => {
    console.error("Não foi possível inserir os dados de demonstração:", error);
    process.exitCode = 1;
  })
  .finally(() => close());
