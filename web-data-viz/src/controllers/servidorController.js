var servidorModel = require("../models/servidorModel")

function listar(req, res) {
    var idEmpresa = req.params.idEmpresa;

    servidorModel.listar(idEmpresa).then(function (servidores) {
        let promessas = servidores.map(servidor => {
            return servidorModel.listarMedicoesServidor(servidor.idServidor).then(medicoes => {
                let limites = { atencao: { cpu: 70, ram: 40, disco: 60 }, critico: { cpu: 80, ram: 50, disco: 70 } };
                
                medicoes.forEach(m => {
                    if (m.tipoMetrica === 'cpu') {
                        limites.atencao.cpu = Number(m.limiteAtencao);
                        limites.critico.cpu = Number(m.limiteCritico);
                    } else if (m.tipoMetrica === 'ram') {
                        limites.atencao.ram = Number(m.limiteAtencao);
                        limites.critico.ram = Number(m.limiteCritico);
                    } else if (m.tipoMetrica === 'disco') {
                        limites.atencao.disco = Number(m.limiteAtencao);
                        limites.critico.disco = Number(m.limiteCritico);
                    }
                });

                servidor.limites = limites;

                if (servidor.hostname === 'SRV-APP-01') {
                    servidor.historico = {
                        horarios: ['22:15', '22:30', '22:45', '23:00', '23:30'],
                        cpu: [72.4, 78.1, 84.5, 89.6, 90.8],
                        ram: [40.1, 41.0, 41.8, 42.0, 42.7],
                        disco: [57.5, 57.6, 57.7, 57.8, 57.7],
                        perdaPacote: "4.8%",
                        processos: [
                            { nome: "svchost.exe", cpu: 45.5 },
                            { nome: "lsass.exe", cpu: 8.7 },
                            { nome: "System", cpu: 8.4 }
                        ]
                    };
                } else if (servidor.hostname === 'SRV-DB-01') {
                    servidor.historico = {
                        horarios: ['22:15', '22:30', '22:45', '23:00', '23:30'],
                        cpu: [45.2, 42.8, 39.0, 35.8, 27.1],
                        ram: [91.0, 91.5, 92.4, 93.1, 94.0],
                        disco: [69.2, 69.1, 69.0, 69.0, 68.9],
                        perdaPacote: "1.5%",
                        processos: [
                            { nome: "svchost.exe", cpu: 14.5 },
                            { nome: "lsass.exe", cpu: 3.0 },
                            { nome: "System", cpu: 3.8 }
                        ]
                    };
                } else {
                    servidor.historico = {
                        horarios: ['22:15', '22:30', '22:45', '23:00', '23:30'],
                        cpu: [10.5, 11.2, 12.0, 12.8, 16.7],
                        situacaoCpu: 0,
                        ram: [41.2, 41.5, 41.9, 42.1, 42.9],
                        situacaoRam: 0,
                        disco: [94.8, 94.7, 94.6, 94.6, 10.5],
                        situacaoDisco: 0,
                        perdaPacote: "0.1%",
                        situacaoPacote: 0
                    };
                }

                return servidor;
            });
        });

        Promise.all(promessas).then(servidoresEnriquecidos => {
            res.status(200).json(servidoresEnriquecidos);
        });

    }).catch(function (erro) {
        console.log(erro);
        res.status(500).json(erro.sqlMessage || erro);
    });
}

function listarSO(req, res) {
    servidorModel.listarSO().then(function (resultado) {
        res.status(200).json(resultado);
    }).catch(function (erro) {
        res.status(500).json(erro.sqlMessage);
    })
}

function deletar(req, res) {
    var idServer = req.params.idServer;

    servidorModel.deletar(idServer).then(function (resultado) {
        res.status(200).json(resultado);
    }).catch(function (erro) {
        res.status(500).json(erro.sqlMessage);
    })
}

function editar(req, res) {
    var idServer = req.params.idServer;
    var hostName = req.body.hostName;
    var modeloId = req.body.modeloId;
    var situacao = req.body.situacao;
    var apelido = req.body.apelido;

    servidorModel.editar(idServer, hostName, modeloId, situacao, apelido)
        .then(function (resultado) {
            res.json(resultado);
        })
        .catch(function (erro) {
            console.log(erro);
            res.status(500).json(erro.sqlMessage);
        });
}

function adicionar(req, res) {
    var idEmpresa = req.params.idEmpresa;
    var hostName = req.body.hostName;
    var modelo = req.body.modelo;
    var situacao = req.body.situacao;
    var apelido = req.body.apelido;
    var so = req.body.so;

    servidorModel.adicionar(idEmpresa, hostName, modelo, situacao, apelido, so)
        .then(function (resultado) {
            res.json(resultado);
        })
        .catch(function (erro) {
            console.log(erro);
            res.status(500).json(erro.sqlMessage);
        });
}


async function buscarAlertasK(req, res) {
    try {
        const idServidor = req.params.idServidor;
        const periodo = req.query.periodo;

        // Chama a função que busca no banco
        const resultado = await servidorModel.buscarAlertasK(idServidor, periodo); // ou o nome da sua função atual
        
        res.json(resultado);
    } catch (erro) {
        // ISSO VAI FORÇAR O ERRO A APARECER NO SEU TERMINAL:
        console.error("ERRO DETALHADO NO BACK-END:", erro);
        
        res.status(500).json({ erro: erro.message });
    }
}

function listarServidoresEmpresa(req, res) {

    var idEmpresa = req.params.idEmpresa;

    servidorModel.listarServidoresEmpresa(idEmpresa)
        .then(function (resultado) {
            res.status(200).json(resultado);
        })
        .catch(function (erro) {
            console.log(erro);
            res.status(500).json(erro.sqlMessage || erro);
        });

}

function buscarAlertasPorComponente(req, res) {
    // Pega o período da query (ex: ?periodo=7+DAY ou 30+DAY), se não vier, assume '7 DAY'
    const periodo = req.query.periodo || '7 DAY';

    servidorModel.listarAlertasPorComponenteEPeriodo(periodo)
        .then(function (resultado) {
            if (resultado.length > 0) {
                res.status(200).json(resultado);
            } else {
                res.status(204).send("Nenhum resultado encontrado!");
            }
        }).catch(function (erro) {
            console.log(erro);
            res.status(500).json(erro.sqlMessage);
        });
}

const { S3Client, GetObjectCommand } = require("@aws-sdk/client-s3");

const credentialsConfig = {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
};

if (process.env.AWS_SESSION_TOKEN && process.env.AWS_SESSION_TOKEN.trim() !== "") {
    credentialsConfig.sessionToken = process.env.AWS_SESSION_TOKEN.trim();
}

const s3Client = new S3Client({
    region: process.env.BUCKET_REGION || "us-east-1",
    credentials: credentialsConfig
});

async function streamParaTexto(stream) {
    const chunks = [];
    for await (const chunk of stream) {
        chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
    }
    return Buffer.concat(chunks).toString("utf-8");
}

async function buscarPredicaoBucket(req, res) {
    try {
        const { idEmpresa, idServidor } = req.params;
        const key = `ouro/${idEmpresa}/${idServidor}/dados.json`;

        const comando = new GetObjectCommand({
            Bucket: process.env.BUCKET_NAME,
            Key: key
        });

        const respostaS3 = await s3Client.send(comando);
        const conteudoTexto = await streamParaTexto(respostaS3.Body);
        const dadosJson = JSON.parse(conteudoTexto);

        const basePredicao = dadosJson.dashboard_predicao || dadosJson;
        const payload = basePredicao[idServidor] || basePredicao;

        return res.status(200).json(payload);
    } catch (erro) {
        console.error("Erro ao buscar predição no bucket:", erro);
        return res.status(500).json({
            mensagem: "Erro ao consultar dados no bucket",
            detalhe: erro.message
        });
    }
}






module.exports = {
    listar,
    deletar,
    editar,
    listarSO,
    adicionar,
    buscarAlertasK,
    listarServidoresEmpresa,
    buscarAlertasPorComponente,
    buscarPredicaoBucket
}