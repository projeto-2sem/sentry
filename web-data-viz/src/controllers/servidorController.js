var servidorModel = require("../models/servidorModel")

function listar(req, res) {
    var idEmpresa = req.params.idEmpresa;

    servidorModel.listar(idEmpresa).then(function (servidores) {
        let promessas = servidores.map(servidor => {
            return servidorModel.listarMedicoesServidor(servidor.idServidor).then(medicoes => {
                let limites = { atencao: { cpu: 70, ram: 40, disco: 60 }, critico: { cpu: 80, ram: 50, disco: 70 } };

                medicoes.forEach(m => {
                    if (m.tipoMetrica.toLowerCase() === 'cpu') {
                        limites.atencao.cpu = Number(m.limiteAtencao);
                        limites.critico.cpu = Number(m.limiteCritico);
                    } else if (m.tipoMetrica.toLowerCase() === 'ram') {
                        limites.atencao.ram = Number(m.limiteAtencao);
                        limites.critico.ram = Number(m.limiteCritico);
                    } else if (m.tipoMetrica.toLowerCase() === 'disco') {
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
                        horarios: ['22:15', '22:30', '22:45', '23:00', '23:15', '23:30', '23:45', '00:00', '00:15', '00:30'],
                        cpu: [10.5, 11.2, 12.0, 12.8, 13.5, 14.2, 15.1, 14.8, 16.2, 90.7],
                        cpu_cores: [4, 4, 4, 4, 4, 4, 4, 4, 4, 4],
                        cpu_threads: [8, 8, 8, 8, 8, 8, 8, 8, 8, 8],
                        situacaoCpu: 0,
                        gpu_percent: [15.2, 18.4, 20.1, 17.5, 22.3, 24.1, 21.8, 19.5, 23.2, 22.3],
                        ram: [41.2, 41.5, 41.9, 42.1, 42.9, 43.2, 43.8, 44.1, 44.5, 80.9],
                        memory_total_gb: [16, 16, 16, 16, 16, 16, 16, 16, 16, 16],
                        swap_percent: [5.2, 5.4, 5.6, 5.8, 6.0, 6.2, 6.5, 6.7, 6.9, 7.1],
                        swap_total: [4, 4, 4, 4, 4, 4, 4, 4, 4, 4],
                        situacaoRam: 0,
                        disco: [94.8, 94.7, 94.6, 94.6, 94.5, 94.4, 94.3, 94.2, 94.1, 10.5],
                        disk_read_time: [12, 14, 13, 15, 18, 16, 19, 17, 21, 18],
                        disk_write_time: [8, 9, 11, 10, 12, 13, 11, 14, 15, 12],
                        disk_total: [512, 512, 512, 512, 512, 512, 512, 512, 512, 512],
                        situacaoDisco: 0,
                        perdaPacote: "1.5%",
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
    var regiao = req.body.regiao;

    servidorModel.editar(idServer, hostName, modeloId, situacao, apelido, regiao)
        .then(function (resultado) {
            res.json(resultado);
        })
        .catch(function (erro) {
            console.log(erro);
            res.status(500).json(erro.sqlMessage);
        });
}

function adicionar(req, res) {
    var empresaId = req.user.empresaId;
    var hostName = req.body.hostName;
    var apelido = req.body.apelido;
    var modelo = req.body.modeloId;
    var macAddress = req.body.macAddress;
    var so = req.body.sistemaOperacional;
    var regiao = req.body.regiao;
    var cpu = req.body.cpu;
    var ram = req.body.ram;
    var disco = req.body.disco;
    var rede = req.body.rede;
    var atencaoCpu = req.body.atencaoCpu;
    var atencaoRam = req.body.atencaoRam;
    var atencaoDisco = req.body.atencaoDisco;
    var atencaoPacote = req.body.atencaoPacote;
    var atencaoAtraso = req.body.atencaoAtraso;
    var atencaoLatencia = req.body.atencaoLatencia;
    var criticoCpu = req.body.criticoCpu;
    var criticoRam = req.body.criticoRam;
    var criticoDisco = req.body.criticoDisco;
    var criticoPacote = req.body.criticoPacote;
    var criticoAtraso = req.body.criticoAtraso;
    var criticoLatencia = req.body.criticoLatencia;

    servidorModel.adicionar(
        empresaId,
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
        criticoLatencia
    )
        .then(function (resultado) {
            res.json(resultado);
        })
        .catch(function (erro) {
            console.log(erro);
            res.status(500).json(erro.sqlMessage);
        });
}

function extrairProcessos(leitura, tipo) {
    const ehCpu = tipo === "cpu";
    const chavePrefixo = ehCpu ? "processo_" : "processo_ram_";
    const regex = ehCpu
        ? /^(.*?) \(PID: (\d+), CPU: ([\d.]+)%\)$/
        : /^(.*?) \(PID: (\d+), RAM: ([\d.]+) GB\)$/;

    return Array.from({ length: 5 }, (_, indice) => {
        const valor = leitura[`${chavePrefixo}${indice + 1}`];
        const correspondencia = typeof valor === "string" ? valor.match(regex) : null;
        if (!correspondencia) return null;

        return {
            nome: correspondencia[1],
            pid: Number(correspondencia[2]),
            [ehCpu ? "cpuPercent" : "ramGb"]: Number(correspondencia[3])
        };
    }).filter(Boolean);
}

async function buscarS3(req, res) {
    const empresaId = req.user.empresaId;
    const vetorId = req.params.vetorId.split(",").map(Number);

    if (!empresaId || vetorId.length === 0 || vetorId.some(isNaN)) {
        return res.status(400).json({
            erro: "Parâmetros empresaId e vetorId são obrigatórios."
        });
    }

    try {
        const resultado = await servidorModel.buscarS3(empresaId, vetorId);

        const historicos = resultado.map(leituras => {

            return {
                horarios: leituras.map(l => l.timestamp),
                cpu_cores: leituras.map(l => Number(l.cpu_cores)),
                cpu: leituras.map(l => Number(l.cpu_percent)),
                cpu_threads: leituras.map(l => Number(l.cpu_threads)),
                gpu_percent: leituras.map(l => Number(l.gpu_percent)),
                disk_read_time: leituras.map(l => Number(l.disk_read_time)),
                disk_total: leituras.map(l => Number(l.disk_total)),
                disco: leituras.map(l => Number(l.disk_usage)),
                disk_write_time: leituras.map(l => Number(l.disk_write_time)),
                ram: leituras.map(l => Number(l.memory_percent)),
                memory_total_gb: leituras.map(l => Number(l.memory_total_gb)),
                swap_percent: leituras.map(l => Number(l.swap_percent)),
                swap_total: leituras.map(l => Number(l.swap_total)),
                perdaPacote: leituras.map(l => Number(l.network_packet_loss_percentage))
            };

        });

        res.status(200).json(historicos);

    } catch (erro) {
        console.log(erro);
        res.status(500).json({ erro: "Erro ao buscar dados do S3" });
    }
}

async function buscarProcessosAlerta(req, res) {
    const empresaId = req.user && req.user.empresaId;
    const idServidor = Number(req.params.idServidor);
    const timestamp = req.query.timestamp;

    if (!empresaId || !Number.isInteger(idServidor) || idServidor <= 0 || !timestamp) {
        return res.status(400).json({
            erro: "Empresa, servidor e timestamp do alerta são obrigatórios."
        });
    }

    try {
        const leitura = await servidorModel.buscarLeituraPorTimestamp(
            empresaId,
            idServidor,
            timestamp
        );

        if (!leitura) {
            return res.status(404).json({
                erro: "Não foi encontrada uma leitura de processos para o momento do alerta."
            });
        }

        return res.status(200).json({
            timestamp: leitura.timestamp,
            processosCpu: extrairProcessos(leitura, "cpu"),
            processosRam: extrairProcessos(leitura, "ram")
        });
    } catch (erro) {
        console.error("Erro ao buscar processos do momento do alerta:", erro);
        return res.status(500).json({
            erro: "Erro ao buscar os processos do momento do alerta."
        });
    }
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
    const idServidor = req.params.idServidor;
    const periodo = req.query.periodo || 'semanal';

    servidorModel.listarAlertasPorComponenteEPeriodo(idServidor, periodo)
        .then(function (resultado) {
            res.status(200).json(resultado);
        }).catch(function (erro) {
            console.log(erro);
            res.status(500).json(erro.sqlMessage);
        });
}

const { S3Client, GetObjectCommand, ListObjectsV2Command } = require("@aws-sdk/client-s3");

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


async function obterUltimaChaveOuro(bucket, idEmpresa, idServidor) {
    const prefixo = `ouro/${idEmpresa}/${idServidor}/`;
    let continuationToken = undefined;
    const objetos = [];

    do {
        const respostaLista = await s3Client.send(
            new ListObjectsV2Command({
                Bucket: bucket,
                Prefix: prefixo,
                ContinuationToken: continuationToken
            })
        );

        for (const item of respostaLista.Contents || []) {
            if (item.Key && item.Key.endsWith(".json")) {
                objetos.push(item);
            }
        }

        continuationToken = respostaLista.IsTruncated ? respostaLista.NextContinuationToken : undefined;
    } while (continuationToken);

    if (objetos.length === 0) {
        return null;
    }

    objetos.sort((a, b) => {
        const diffTempo = new Date(b.LastModified || 0) - new Date(a.LastModified || 0);
        if (diffTempo !== 0) return diffTempo;
        return String(b.Key).localeCompare(String(a.Key));
    });

    return objetos[0].Key;
}

async function buscarPredicaoBucket(req, res) {
    try {
        const { idEmpresa, idServidor } = req.params;

        if (!idEmpresa || !idServidor) {
            return res.status(400).json({
                mensagem: "Os parâmetros idEmpresa e idServidor são obrigatórios."
            });
        }

        if (!process.env.BUCKET_NAME) {
            return res.status(500).json({
                mensagem: "Variável de ambiente BUCKET_NAME não configurada."
            });
        }

        let apelidoServidor = null;
        let hostnameBanco = null;
        const limitesCriticos = { cpu: 80, ram: 80, disco: 80 };

        try {
            const servidoresEmpresa = await servidorModel.listarServidoresEmpresa(idEmpresa);
            const servidorEncontrado = Array.isArray(servidoresEmpresa)
                ? servidoresEmpresa.find(s => String(s.idServidor) === String(idServidor))
                : null;

            if (servidorEncontrado) {
                apelidoServidor = servidorEncontrado.apelido || null;
                hostnameBanco = servidorEncontrado.hostname || null;
            }

            if (typeof servidorModel.listarMedicoesServidor === "function") {
                const medicoes = await servidorModel.listarMedicoesServidor(idServidor);
                (medicoes || []).forEach((m) => {
                    const tipo = String(m.tipoMetrica || m.apelido || "").toLowerCase();
                    const crit = Number(m.limiteCritico);
                    if (!Number.isNaN(crit) && crit > 0) {
                        if (tipo.includes("cpu")) limitesCriticos.cpu = crit;
                        else if (tipo.includes("ram") || tipo.includes("memory")) limitesCriticos.ram = crit;
                        else if (tipo.includes("disk") || tipo.includes("disco")) limitesCriticos.disco = crit;
                    }
                });
            }
        } catch (errBanco) {
            console.warn("Aviso ao consultar metadados do servidor no banco:", errBanco.message);
        }

        const key = await obterUltimaChaveOuro(process.env.BUCKET_NAME, idEmpresa, idServidor);

        if (!key) {
            return res.status(404).json({
                mensagem: `Nenhum arquivo .json encontrado em ouro/${idEmpresa}/${idServidor}/.`
            });
        }

        const respostaS3 = await s3Client.send(
            new GetObjectCommand({
                Bucket: process.env.BUCKET_NAME,
                Key: key
            })
        );

        const conteudoTexto = await streamParaTexto(respostaS3.Body);
        const dadosJson = JSON.parse(conteudoTexto);

        const predicaoBruta = dadosJson.dashboard_predicao || dadosJson;
        const predicaoServidor =
            predicaoBruta && typeof predicaoBruta === "object" && predicaoBruta[idServidor]
                ? predicaoBruta[idServidor]
                : predicaoBruta;

        const registros = Array.isArray(dadosJson.registros) ? dadosJson.registros : [];
        const ultimoRegistro = registros.length > 0 ? registros[registros.length - 1] : null;

        const apelidoFinal =
            apelidoServidor ||
            dadosJson.apelido ||
            (ultimoRegistro && ultimoRegistro.apelido) ||
            hostnameBanco ||
            (ultimoRegistro && ultimoRegistro.hostname) ||
            null;

        return res.status(200).json({
            arquivoKey: key,
            apelido: apelidoFinal,
            hostname: hostnameBanco || dadosJson.hostname || (ultimoRegistro && ultimoRegistro.hostname) || null,
            limitesCriticos,
            registros,
            dashboard_predicao: predicaoServidor,
            cpu: predicaoServidor && predicaoServidor.cpu ? predicaoServidor.cpu : undefined,
            ram: predicaoServidor && predicaoServidor.ram ? predicaoServidor.ram : undefined,
            disco: predicaoServidor && predicaoServidor.disco ? predicaoServidor.disco : undefined
        });
    } catch (erro) {
        console.error("Erro ao buscar predição no bucket:", erro);

        if (erro.name === "NoSuchKey" || erro.$metadata?.httpStatusCode === 404) {
            return res.status(404).json({
                mensagem: "Arquivo de predição não encontrado no bucket.",
                detalhe: erro.message
            });
        }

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
    buscarS3,
    buscarProcessosAlerta,
    buscarAlertasK,
    listarServidoresEmpresa,
    buscarAlertasPorComponente,
    buscarPredicaoBucket
}