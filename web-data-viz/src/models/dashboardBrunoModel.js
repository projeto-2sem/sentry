var database = require("../database/config");

function buscarAlertas() {

    var instrucaoSql = `
        SELECT
            a.id,
            a.servidorId,
            a.jira_key,
            a.componente,
            a.tipo_alerta,
            a.descricao,
            a.prioridade,
            a.created_at,
            s.apelido,
            s.hostname,
            s.mac,
            s.dataCriacao AS dataCriacaoServidor,
            (SELECT MIN(dataCriacao) FROM servidor) AS primeiraDataServidor
        FROM alertas a
        JOIN servidor s ON a.servidorId = s.idServidor
        ORDER BY a.created_at DESC;
    `;

    console.log("Executando a instrução SQL:");
    console.log(instrucaoSql);

    return database.executar(instrucaoSql);
}

module.exports = {
    buscarAlertas
};