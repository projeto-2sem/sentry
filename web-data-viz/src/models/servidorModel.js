var database = require("../database/config")
const { S3Client, ListObjectsV2Command, GetObjectCommand } = require("@aws-sdk/client-s3");

const s3ClientInstance = new S3Client({
    region: "us-east-1",
    credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
        sessionToken: process.env.AWS_SESSION_TOKEN
    }
});

function listar(idEmpresa) {
    var instrucao = `
        SELECT 
            s.idServidor, 
            s.apelido, 
            s.hostname, 
            s.modelo, 
            s.mac,
            s.status, 
            so.nome as sistemaOperacional,
            DATE_FORMAT(s.dataCriacao, '%d/%m/%Y') dataCriacao
        FROM servidor s
        JOIN sistema_operacional so ON s.sistemaOperacionalId = so.idSistemaOperacional
        WHERE empresaId = ${idEmpresa};
    `;
    console.log("Executando a instrução SQL: \n" + instrucao);
    return database.executar(instrucao);
}

function listarMedicoesServidor(idServidor) {
    var instrucao = `
        SELECT sm.servidorId, sm.tipoMedicaoId, sm.ativo, sm.limiteCritico, sm.limiteAtencao, tm.apelido as tipoMetrica
        FROM servidor_medicao sm
        JOIN tipo_medicao tm ON sm.tipoMedicaoId = tm.idTipoMedicao
        WHERE sm.servidorId = ${idServidor};
    `;
    return database.executar(instrucao);
}

function listarSO() {
    var instrucao = `
        SELECT * FROM sistema_operacional;
    `;
    console.log("Executando a instrução SQL: \n" + instrucao);
    return database.executar(instrucao);
}

function deletar(idServer) {
    idServer = Number(idServer);

    var instrucao1 = `
        DELETE FROM servidor_medicao
        WHERE servidorId = ${idServer};
    `;

    var instrucao2 = `
        DELETE FROM servidor
        WHERE idServidor = ${idServer};
    `
    return database.executar(instrucao1)
        .then(function () {
            console.log("Métricas excluídas.");
            console.log("Excluindo servidor:", idServer);

            return database.executar(instrucao2);
        });
}

function editar(idServer, hostName, modeloId, situacao, apelido, regiao) {
    var instrucaoSql = `
        UPDATE servidor
        SET hostname = '${hostName}', modelo = '${modeloId}', apelido = '${apelido}', status = ${situacao}, regiao = '${regiao}'
        WHERE idServidor = ${idServer};
    `;
    console.log("Executando a instrução SQL: \n" + instrucaoSql);
    return database.executar(instrucaoSql);
}

function adicionar(empresaId,
    hostName,
    apelido,
    modelo,
    macAddress,
    so,
    regiao,
    cpu,
    ram,
    disco,
    rede,
    atencaoCpu,
    atencaoRam,
    atencaoDisco,
    atencaoPacote,
    atencaoAtraso,
    atencaoLatencia,
    criticoCpu,
    criticoRam,
    criticoDisco,
    criticoPacote,
    criticoAtraso,
    criticoLatencia) {
    var instrucaoSql = `
        INSERT INTO servidor (hostname, mac, empresaId, modelo, sistemaOperacionalId, apelido, status) 
        VALUES ("${hostName}", "A1:B2:C3:D4:E5:F6", ${idEmpresa}, '${modelo}', '${so}', '${apelido}', ${situacao});
    `;
    console.log("Executando a instrução SQL: \n" + instrucaoSql);
    return database.executar(instrucaoSql);
}


async function buscarS3(empresaId, vetorId) {
    // const bucketName = "amzn-s3-dashboard";
    const bucketName = "amzn-datalake-medalion-sentry";
    let todasLeituras = [];

    for (let i = 0; i < vetorId.length; i++) {

        const prefixo = `ouro/${empresaId}/${vetorId[i]}/`;

        try {
            const listCommand = new ListObjectsV2Command({
                Bucket: bucketName,
                Prefix: prefixo
            });

            const listResponse = await s3ClientInstance.send(listCommand);

            const arquivosOrdenados = (listResponse.Contents || [])
                .filter(arquivo => arquivo.Key.endsWith(".json"))
                .sort((a, b) => b.LastModified - a.LastModified);

            const ultimosArquivos = arquivosOrdenados.slice(0, 1);

            // Se não encontrar arquivos, pula para a próxima pasta
            if (ultimosArquivos.length === 0) {
                console.log(`Nenhum arquivo encontrado na pasta: ${prefixo}`);
                todasLeituras.push([]);
                continue;
            }

            const arquivo = ultimosArquivos[0];

            const getCommand = new GetObjectCommand({
                Bucket: bucketName,
                Key: arquivo.Key
            });

            const response = await s3ClientInstance.send(getCommand);
            const conteudo = await response.Body.transformToString();

            const json = JSON.parse(conteudo);

            todasLeituras.push(json.registros || []);

        } catch (error) {
            console.error(`Erro ao buscar dados da pasta ${prefixo}:`, error);
            continue;
        }
    }

    return todasLeituras;

}


function listarServidoresEmpresa(idEmpresa) {

    var instrucaoSql = `
        SELECT
            idServidor,
            apelido,
            hostname
        FROM servidor
        WHERE empresaId = ${idEmpresa};
    `;

    return database.executar(instrucaoSql);
}

function buscarAlertasK(idServidor, periodo) {
    let filtro = "created_at >= CURDATE() - INTERVAL 6 DAY";   // semanal: últimos 7 dias
    let agrupar = "DATE_FORMAT(created_at, '%Y-%m-%d')";       // dia a dia

    if (periodo == 'mensal') {
        filtro = "created_at >= CURDATE() - INTERVAL 29 DAY";  // mensal: últimos 30 dias
    }

    if (periodo == 'anual') {
        filtro = "created_at >= DATE_FORMAT(CURDATE() - INTERVAL 11 MONTH, '%Y-%m-01')"; // últimos 12 meses
        agrupar = "DATE_FORMAT(created_at, '%Y-%m-01')";       // mês a mês
    }

    const instrucao = `
        SELECT
            ${agrupar} AS data,
            tipo_alerta,
            COUNT(*) AS total
        FROM alertas
        WHERE servidorId = ${Number(idServidor)}
          AND ${filtro}
        GROUP BY ${agrupar}, tipo_alerta
        ORDER BY data ASC;
    `;

    return database.executar(instrucao);
}

function listarAlertasPorComponenteEPeriodo(idServidor, periodo) {
    let filtro = "created_at >= CURDATE() - INTERVAL 6 DAY";   // semanal

    if (periodo == 'mensal') {
        filtro = "created_at >= CURDATE() - INTERVAL 29 DAY";  // mensal
    }

    if (periodo == 'anual') {
        filtro = "created_at >= DATE_FORMAT(CURDATE() - INTERVAL 11 MONTH, '%Y-%m-01')"; // anual
    }

    const instrucao = `
        SELECT
            componente AS tipoComponente,
            COUNT(id) AS totalAlertas
        FROM alertas
        WHERE servidorId = ${Number(idServidor)}
          AND ${filtro}
        GROUP BY componente
        ORDER BY componente ASC;
    `;

    return database.executar(instrucao);
}




module.exports = {
    listar,
    listarMedicoesServidor,
    deletar,
    editar,
    listarSO,
    adicionar,
    buscarS3,
    buscarAlertasK,
    listarServidoresEmpresa,
    listarAlertasPorComponenteEPeriodo
};