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
        WHERE empresaId = ${idEmpresa} AND s.status = 1;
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

function editar(idServer, hostName, modeloId, situacao, apelido) {
    var instrucaoSql = `
        UPDATE servidor
        SET hostname = '${hostName}', modelo = '${modeloId}', apelido = '${apelido}', status = ${situacao}
        WHERE idServidor = ${idServer};
    `;
    console.log("Executando a instrução SQL: \n" + instrucaoSql);
    return database.executar(instrucaoSql);
}

function adicionar(idEmpresa, hostName, modelo, situacao, apelido, so) {
    var instrucaoSql = `
        INSERT INTO servidor (hostname, mac, empresaId, modelo, sistemaOperacionalId, apelido, status) 
        VALUES ("${hostName}", "A1:B2:C3:D4:E5:F6", ${idEmpresa}, '${modelo}', '${so}', '${apelido}', ${situacao});
    `;
    console.log("Executando a instrução SQL: \n" + instrucaoSql);
    return database.executar(instrucaoSql);
}


async function buscarS3(empresaId, vetorId) {
    const bucketName = "amzn-s3-dashboard";
    let todasLeituras = [];

    for (let i = 0; i < vetorId.length; i++) {        
        console.log("aqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq" + vetorId[i])
    }

    for (let i = 0; i < vetorId.length; i++) {
        const prefixo = `gold/${empresaId}/${vetorId[i]}/`;
        try {
            const listCommand = new ListObjectsV2Command({
                Bucket: bucketName,
                Prefix: prefixo
            });

            const listResponse = await s3ClientInstance.send(listCommand);

            console.log("Resposta completa do S3:", listResponse);
            console.log(
                "Arquivos encontrados:",
                listResponse.Contents?.map(arquivo => arquivo.Key)
            );

            // Filtra apenas arquivos JSON e ordena do mais recente para o mais antigo
            const arquivosOrdenados = (listResponse.Contents || [])
                .filter(arquivo => arquivo.Key.endsWith(".json"))
                .sort((a, b) => b.LastModified - a.LastModified);

            // Pega no máximo os 10 arquivos mais recentes
            const ultimosArquivos = arquivosOrdenados.slice(0, 1);

            // Verifica se existe pelo menos um arquivo
            if (ultimosArquivos.length === 0) {
                throw new Error("Nenhum arquivo JSON encontrado no S3.");
            }

            // Busca o conteúdo de cada arquivo
            const dados = await Promise.all(
                ultimosArquivos.map(async (arquivo) => {
                    const getCommand = new GetObjectCommand({
                        Bucket: bucketName,
                        Key: arquivo.Key
                    });

                    const response = await s3ClientInstance.send(getCommand);
                    const conteudo = await response.Body.transformToString();

                    return JSON.parse(conteudo);
                })
            );

            todasLeituras.push(...dados);

        } catch (error) {
            console.error("Erro ao buscar dados do S3:", error);
            throw error;
        }
    }

    return todasLeituras;

}


module.exports = {
    listar,
    listarMedicoesServidor,
    deletar,
    editar,
    listarSO,
    adicionar,
    buscarS3
};