var database = require("../database/config");
const { S3Client, ListObjectsV2Command, GetObjectCommand } = require("@aws-sdk/client-s3");

const PERIODO_VALIDOS = ["dia", "semana", "mes", "ano"];
const GRANULARIDADES_VALIDAS = PERIODO_VALIDOS;

const BUCKET_NAME = process.env.AWS_BUCKET_ANALYTICS || "amzn-datalake-medalion-sentry";
const CORES_ESTADO_REGIAO = {
    CRITICO: "#ef4444",
    ATENCAO: "#f59e0b",
    OK: "#3b82f6"
};

const s3ClientInstance = new S3Client({
    region: process.env.AWS_REGION || "us-east-1",
    credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
        sessionToken: process.env.AWS_SESSION_TOKEN
    }
});

function escapeSqlLiteral(valor) {
    return String(valor).replace(/'/g, "''");
}

function filtroRegiaoSql(regiao, aliasTabela) {
    if (!regiao || String(regiao).trim().toLowerCase() === "todas") {
        return "";
    }

    return ` AND LOWER(TRIM(${aliasTabela}.regiao)) = LOWER(TRIM('${escapeSqlLiteral(regiao)}'))`;
}

function normalizarTexto(valor) {
    if (!valor) {
        return "";
    }

    return String(valor).trim().toLowerCase();
}

function toNumber(valor) {
    const numero = Number(valor);
    if (Number.isNaN(numero)) {
        return 0;
    }

    return numero;
}

function parseTimestamp(valor) {
    if (!valor) {
        return null;
    }

    const texto = String(valor).trim();
    const data = new Date(texto.replace(" ", "T"));
    if (Number.isNaN(data.getTime())) {
        return null;
    }

    return data;
}

function calcularDelta(atual, anterior) {
    const valorAtual = toNumber(atual);
    const valorAnterior = toNumber(anterior);
    const delta = valorAtual - valorAnterior;
    if (delta < 0) {
        return valorAtual;
    }

    return delta;
}

function media(valores) {
    if (!valores || valores.length === 0) {
        return 0;
    }

    let soma = 0;
    for (let i = 0; i < valores.length; i += 1) {
        soma += toNumber(valores[i]);
    }

    return soma / valores.length;
}

function mediana(valores) {
    if (!valores || valores.length === 0) {
        return 0;
    }

    const copia = valores.slice().sort(function (a, b) {
        return a - b;
    });
    const meio = Math.floor(copia.length / 2);

    if (copia.length % 2 === 0) {
        return (copia[meio - 1] + copia[meio]) / 2;
    }

    return copia[meio];
}

function medianaMovel(valores, janela) {
    if (!valores || valores.length === 0) {
        return [];
    }

    const tamanhoJanela = janela || 3;
    const metade = Math.floor(tamanhoJanela / 2);
    const saida = [];

    for (let i = 0; i < valores.length; i += 1) {
        const inicio = Math.max(0, i - metade);
        const fim = Math.min(valores.length - 1, i + metade);
        const trecho = [];

        for (let j = inicio; j <= fim; j += 1) {
            trecho.push(toNumber(valores[j]));
        }

        saida.push(mediana(trecho));
    }

    return saida;
}

function regressaoLinear(pontos) {
    if (!pontos || pontos.length < 2) {
        return { slope: 0, intercept: 0 };
    }

    let somaX = 0;
    let somaY = 0;
    let somaXY = 0;
    let somaX2 = 0;
    const n = pontos.length;

    for (let i = 0; i < n; i += 1) {
        const x = toNumber(pontos[i].x);
        const y = toNumber(pontos[i].y);
        somaX += x;
        somaY += y;
        somaXY += x * y;
        somaX2 += x * x;
    }

    const denominador = (n * somaX2) - (somaX * somaX);
    if (denominador === 0) {
        return { slope: 0, intercept: 0 };
    }

    const slope = ((n * somaXY) - (somaX * somaY)) / denominador;
    const intercept = (somaY - (slope * somaX)) / n;
    return { slope, intercept };
}

function calcularPercentualPerda(registro) {
    const perdaInformada = toNumber(registro.network_packet_loss_percentage);
    if (perdaInformada > 0) {
        return perdaInformada;
    }

    const pacotesPerdidos =
        toNumber(registro.delta_drops_in) +
        toNumber(registro.delta_drops_out) +
        toNumber(registro.delta_errors_in) +
        toNumber(registro.delta_errors_out);

    const totalPacotes = toNumber(registro.delta_packets_recv) + toNumber(registro.delta_packets_sent);
    if (totalPacotes <= 0) {
        return 0;
    }

    return (pacotesPerdidos * 100) / totalPacotes;
}

function registroPertenceAoServidor(registro, servidor) {
    const macRegistro = normalizarTexto(registro.mac);
    const macServidor = normalizarTexto(servidor.mac);

    if (!macRegistro || !macServidor) {
        return true;
    }

    return macRegistro === macServidor;
}

function construirIntervalo(filtros, dataReferencia) {
    const referencia = dataReferencia || new Date();
    const inicio = new Date(referencia.getTime());
    const fim = new Date(referencia.getTime());
    const granularidade = filtros.granularidade || "dia";

    if (filtros.dataInicio && filtros.dataFim) {
        return {
            inicio: new Date(filtros.dataInicio.getTime()),
            fim: new Date(filtros.dataFim.getTime())
        };
    }

    if (granularidade === "dia") {
        inicio.setHours(0, 0, 0, 0);
    } else if (granularidade === "semana") {
        inicio.setHours(0, 0, 0, 0);
        const diaSemana = inicio.getDay();
        const deslocamento = diaSemana === 0 ? 6 : diaSemana - 1;
        inicio.setDate(inicio.getDate() - deslocamento);
    } else if (granularidade === "mes") {
        inicio.setHours(0, 0, 0, 0);
        inicio.setDate(1);
    } else if (granularidade === "ano") {
        const anoRef = referencia.getFullYear();
        inicio.setFullYear(anoRef, 0, 1);
        inicio.setHours(0, 0, 0, 0);
        fim.setFullYear(anoRef, 11, 31);
        fim.setHours(23, 59, 59, 999);
    }

    return {
        inicio,
        fim
    };
}

function limiteNumerico(valor) {
    if (valor === null || valor === undefined || valor === "") {
        return null;
    }

    const numero = Number(valor);
    if (Number.isNaN(numero) || numero <= 0) {
        return null;
    }

    return numero;
}

function classificarValorPorLimite(valor, limiteAtencao, limiteCritico) {
    const atencao = limiteNumerico(limiteAtencao);
    const critico = limiteNumerico(limiteCritico);

    if (critico !== null && valor >= critico) {
        return "CRITICO";
    }

    if (atencao !== null && valor >= atencao) {
        return "ATENCAO";
    }

    return "OK";
}

function classificarStatusPorOrdem(statuses) {
    if (statuses.indexOf("CRITICO") >= 0) {
        return "CRITICO";
    }

    if (statuses.indexOf("ATENCAO") >= 0) {
        return "ATENCAO";
    }

    return "OK";
}

function statusPredicaoParaLabel(status) {
    if (status === "CRITICO") {
        return "Crítico";
    }

    if (status === "ATENCAO") {
        return "Atenção";
    }

    return "Estável";
}

function gerarPredicaoLinear(valoresHistoricos, quantidadePontos) {
    if (!Array.isArray(valoresHistoricos) || valoresHistoricos.length === 0) {
        return [];
    }

    const janela = valoresHistoricos.slice(-Math.min(6, valoresHistoricos.length));
    const ultimoValor = janela[janela.length - 1];
    const primeiroValor = janela[0];
    const divisor = Math.max(1, janela.length - 1);
    const slope = (ultimoValor - primeiroValor) / divisor;
    const previsoes = [];

    for (let i = 1; i <= quantidadePontos; i += 1) {
        const projetado = ultimoValor + (slope * i);
        previsoes.push(Number(Math.max(0, projetado).toFixed(2)));
    }

    return previsoes;
}

function consolidarLimitesContexto(servidoresAnalise) {
    const limites = {
        jitter: { atencao: [], critico: [] },
        perda: { atencao: [], critico: [] },
        latencia: { atencao: [], critico: [] }
    };

    for (let i = 0; i < servidoresAnalise.length; i += 1) {
        const item = servidoresAnalise[i].limites || {};

        const jitterAtencao = limiteNumerico(item.atencao && item.atencao.jitter);
        const jitterCritico = limiteNumerico(item.critico && item.critico.jitter);
        const perdaAtencao = limiteNumerico(item.atencao && item.atencao.perda);
        const perdaCritico = limiteNumerico(item.critico && item.critico.perda);
        const latenciaAtencao = limiteNumerico(item.atencao && item.atencao.latencia);
        const latenciaCritico = limiteNumerico(item.critico && item.critico.latencia);

        if (jitterAtencao !== null) limites.jitter.atencao.push(jitterAtencao);
        if (jitterCritico !== null) limites.jitter.critico.push(jitterCritico);
        if (perdaAtencao !== null) limites.perda.atencao.push(perdaAtencao);
        if (perdaCritico !== null) limites.perda.critico.push(perdaCritico);
        if (latenciaAtencao !== null) limites.latencia.atencao.push(latenciaAtencao);
        if (latenciaCritico !== null) limites.latencia.critico.push(latenciaCritico);
    }

    return {
        jitter: {
            atencao: limites.jitter.atencao.length > 0 ? Number(mediana(limites.jitter.atencao).toFixed(2)) : null,
            critico: limites.jitter.critico.length > 0 ? Number(mediana(limites.jitter.critico).toFixed(2)) : null
        },
        perda: {
            atencao: limites.perda.atencao.length > 0 ? Number(mediana(limites.perda.atencao).toFixed(2)) : null,
            critico: limites.perda.critico.length > 0 ? Number(mediana(limites.perda.critico).toFixed(2)) : null
        },
        latencia: {
            atencao: limites.latencia.atencao.length > 0 ? Number(mediana(limites.latencia.atencao).toFixed(2)) : null,
            critico: limites.latencia.critico.length > 0 ? Number(mediana(limites.latencia.critico).toFixed(2)) : null
        }
    };
}

function obterEstadoPorRegra(metricas, limites) {
    const limiteAtencao = {
        latencia: limiteNumerico(limites.atencao && limites.atencao.latencia),
        jitter: limiteNumerico(limites.atencao && limites.atencao.jitter),
        perda: limiteNumerico(limites.atencao && limites.atencao.perda)
    };
    const limiteCritico = {
        latencia: limiteNumerico(limites.critico && limites.critico.latencia),
        jitter: limiteNumerico(limites.critico && limites.critico.jitter),
        perda: limiteNumerico(limites.critico && limites.critico.perda)
    };

    const metricasCriticas = [];
    const metricasAtencao = [];

    if (limiteCritico.latencia !== null && metricas.maxLatencia >= limiteCritico.latencia) {
        metricasCriticas.push("latencia");
    } else if (limiteAtencao.latencia !== null && metricas.maxLatencia >= limiteAtencao.latencia) {
        metricasAtencao.push("latencia");
    }

    if (limiteCritico.jitter !== null && metricas.maxJitter >= limiteCritico.jitter) {
        metricasCriticas.push("jitter");
    } else if (limiteAtencao.jitter !== null && metricas.maxJitter >= limiteAtencao.jitter) {
        metricasAtencao.push("jitter");
    }

    if (limiteCritico.perda !== null && metricas.maxPerdaPct >= limiteCritico.perda) {
        metricasCriticas.push("perda");
    } else if (limiteAtencao.perda !== null && metricas.maxPerdaPct >= limiteAtencao.perda) {
        metricasAtencao.push("perda");
    }

    if (metricasCriticas.length > 0) {
        return { estado: "CRITICO", metricas: metricasCriticas };
    }

    if (metricasAtencao.length > 0) {
        return { estado: "ATENCAO", metricas: metricasAtencao };
    }

    return { estado: "OK", metricas: [] };
}

function gerarPrevisaoCriticidade(servidor) {
    const series = servidor.series || [];
    const limitesCriticos = (servidor.limites && servidor.limites.critico) || {};

    if (series.length < 3) {
        return null;
    }

    const candidatos = [
        { chave: "latencia", limite: limitesCriticos.latencia, rotulo: "latência" },
        { chave: "jitter", limite: limitesCriticos.jitter, rotulo: "jitter" },
        { chave: "perda", limite: limitesCriticos.perda, rotulo: "perda de pacotes" }
    ];

    let melhor = null;

    for (let i = 0; i < candidatos.length; i += 1) {
        const candidato = candidatos[i];
        const limiteCriticoValido = limiteNumerico(candidato.limite);

        if (limiteCriticoValido === null) {
            continue;
        }

        const valores = series.map(function (item) {
            if (candidato.chave === "latencia") {
                return toNumber(item.latencia);
            }

            if (candidato.chave === "jitter") {
                return toNumber(item.jitter);
            }

            return toNumber(item.perda);
        });

        const suavizado = medianaMovel(valores, 3);
        const t0 = series[0].timestamp.getTime();
        const pontos = [];

        for (let j = 0; j < series.length; j += 1) {
            const minutos = (series[j].timestamp.getTime() - t0) / 60000;
            pontos.push({ x: minutos, y: suavizado[j] });
        }

        const regressao = regressaoLinear(pontos);
        const valorAtual = suavizado[suavizado.length - 1];

        if (regressao.slope <= 0 || valorAtual >= limiteCriticoValido) {
            continue;
        }

        const minutosParaCritico = (limiteCriticoValido - valorAtual) / regressao.slope;
        if (minutosParaCritico < 0 || minutosParaCritico > 7 * 24 * 60) {
            continue;
        }

        if (!melhor || minutosParaCritico < melhor.minutosParaCritico) {
            melhor = {
                metrica: candidato.rotulo,
                minutosParaCritico: minutosParaCritico
            };
        }
    }

    if (!melhor) {
        return null;
    }

    return {
        idServidor: servidor.idServidor,
        servidor: servidor.apelido || servidor.hostname || `Servidor ${servidor.idServidor}`,
        regiao: servidor.regiao,
        metrica: melhor.metrica,
        minutosParaCritico: Number(melhor.minutosParaCritico.toFixed(1))
    };
}

function bucketTemporal(data, granularidade) {
    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, "0");
    const dia = String(data.getDate()).padStart(2, "0");
    const hora = String(data.getHours()).padStart(2, "0");

    if (granularidade === "dia") {
        return {
            chave: `${ano}-${mes}-${dia} ${hora}:00`,
            label: `${hora}:00`,
            ordem: new Date(ano, data.getMonth(), data.getDate(), data.getHours(), 0, 0, 0).getTime()
        };
    }

    if (granularidade === "ano") {
        return {
            chave: `${ano}-${mes}`,
            label: `${mes}/${ano}`,
            ordem: new Date(ano, data.getMonth(), 1, 0, 0, 0, 0).getTime()
        };
    }

    if (granularidade === "semana" || granularidade === "mes") {
        const diaDoMes = data.getDate();
        const semana = diaDoMes <= 7 ? 1 : (diaDoMes <= 14 ? 2 : (diaDoMes <= 21 ? 3 : 4));
        return {
            chave: `${ano}-${mes}-S${semana}`,
            label: `S${semana} (${dia}/${mes})`,
            ordem: data.getTime()
        };
    }

    return {
        chave: `${ano}-${mes}-${dia}`,
        label: `${dia}/${mes}`,
        ordem: data.getTime()
    };
}

async function listarObjetosS3(prefixo) {
    const arquivos = [];
    let continuationToken;
    const prefixoLimpo = String(prefixo || "").replace(/^\/+/, "");

    do {
        const command = new ListObjectsV2Command({
            Bucket: BUCKET_NAME,
            Prefix: prefixoLimpo,
            ContinuationToken: continuationToken
        });

        const resposta = await s3ClientInstance.send(command);
        const conteudo = resposta.Contents || [];

        for (let i = 0; i < conteudo.length; i += 1) {
            if (conteudo[i].Key) {
                arquivos.push(conteudo[i].Key);
            }
        }

        continuationToken = resposta.IsTruncated ? resposta.NextContinuationToken : undefined;
    } while (continuationToken);

    return arquivos;
}

function parseCsv(conteudo) {
    const linhas = String(conteudo || "").split(/\r?\n/).filter(Boolean);
    if (linhas.length <= 1) {
        return [];
    }

    const separador = linhas[0].includes(";") ? ";" : ",";
    const cabecalho = linhas[0].split(separador).map(function (item) {
        return item.trim();
    });
    const registros = [];

    for (let i = 1; i < linhas.length; i += 1) {
        const colunas = linhas[i].split(separador);
        const registro = {};
        for (let j = 0; j < cabecalho.length; j += 1) {
            registro[cabecalho[j]] = (colunas[j] || "").trim();
        }
        registros.push(registro);
    }

    return registros;
}

async function carregarRegistrosDoArquivo(chaveArquivo) {
    const command = new GetObjectCommand({
        Bucket: BUCKET_NAME,
        Key: chaveArquivo
    });

    const resposta = await s3ClientInstance.send(command);
    const conteudo = await resposta.Body.transformToString();

    try {
        const json = JSON.parse(conteudo);

        if (Array.isArray(json)) {
            return json;
        }

        if (json && typeof json === "object") {
            if (Array.isArray(json.registros)) {
                return json.registros;
            }
            return [json];
        }

        return [];
    } catch (erroJson) {
        return parseCsv(conteudo);
    }
}

async function buscarServidoresPorEmpresaERegiao(empresaId, regiao) {
    const filtroRegiao = filtroRegiaoSql(regiao, "s");
    const instrucaoSql = `
        SELECT
            s.idServidor,
            s.apelido,
            s.hostname,
            s.mac,
            s.regiao,
            s.status
        FROM servidor s
        WHERE s.empresaId = ${empresaId}
        ${filtroRegiao};
    `;

    return database.executar(instrucaoSql);
}

async function buscarLimitesRedePorServidor(empresaId, regiao) {
    const filtroRegiao = filtroRegiaoSql(regiao, "s");

    const instrucaoSql = `
        SELECT
            s.idServidor,
            sm.tipoMedicaoId,
            tm.apelido AS tipoMetrica,
            sm.limiteAtencao,
            sm.limiteCritico,
            sm.ativo
        FROM servidor s
        JOIN servidor_medicao sm
            ON sm.servidorId = s.idServidor
        JOIN tipo_medicao tm
            ON tm.idTipoMedicao = sm.tipoMedicaoId
        WHERE s.empresaId = ${empresaId}
          AND sm.ativo = 1
        ${filtroRegiao};
    `;

    const linhas = await database.executar(instrucaoSql);
    const limites = {};

    const mapaMetricas = {
        net_latency_ms: "latencia",
        network_packet_loss_percentage: "perda",
        net_jitter_ms: "jitter"
    };

    for (let i = 0; i < linhas.length; i += 1) {
        const linha = linhas[i];
        const idServidor = String(linha.idServidor);

        if (!limites[idServidor]) {
            limites[idServidor] = {
                atencao: {
                    latencia: null,
                    perda: null,
                    jitter: null
                },
                critico: {
                    latencia: null,
                    perda: null,
                    jitter: null
                }
            };
        }

        const nomeMetrica = mapaMetricas[linha.tipoMetrica];

        if (!nomeMetrica) continue;

        limites[idServidor].atencao[nomeMetrica] =
            toNumber(linha.limiteAtencao);

        limites[idServidor].critico[nomeMetrica] =
            toNumber(linha.limiteCritico);
    }

    return limites;
}

function consolidarPrioridadeRegional(servidoresAnalise) {
    const resumo = {};

    for (let i = 0; i < servidoresAnalise.length; i += 1) {
        const servidor = servidoresAnalise[i];
        const nomeRegiao = String(servidor.regiao || "").trim();
        if (!nomeRegiao) {
            continue;
        }

        if (!resumo[nomeRegiao]) {
            resumo[nomeRegiao] = {
                regiao: nomeRegiao,
                criticos: 0,
                atencao: 0,
                ok: 0,
                estado: "OK",
                cor: CORES_ESTADO_REGIAO.OK
            };
        }

        if (servidor.estadoRede === "CRITICO") {
            resumo[nomeRegiao].criticos += 1;
        } else if (servidor.estadoRede === "ATENCAO") {
            resumo[nomeRegiao].atencao += 1;
        } else {
            resumo[nomeRegiao].ok += 1;
        }
    }

    const regioes = Object.keys(resumo).map(function (chave) {
        const item = resumo[chave];
        if (item.criticos > 0) {
            item.estado = "CRITICO";
            item.cor = CORES_ESTADO_REGIAO.CRITICO;
        } else if (item.atencao > 0) {
            item.estado = "ATENCAO";
            item.cor = CORES_ESTADO_REGIAO.ATENCAO;
        }

        return item;
    });

    if (regioes.length === 0) {
        return {
            regiaoPrioritaria: "",
            regioes: []
        };
    }

    const maiorCritico = Math.max.apply(null, regioes.map(function (r) { return r.criticos; }));
    let prioritarias;
    if (maiorCritico > 0) {
        prioritarias = regioes.filter(function (r) { return r.criticos === maiorCritico; });
    } else {
        const maiorAtencao = Math.max.apply(null, regioes.map(function (r) { return r.atencao; }));
        if (maiorAtencao > 0) {
            prioritarias = regioes.filter(function (r) { return r.atencao === maiorAtencao; });
        } else {
            prioritarias = regioes.slice();
        }
    }

    prioritarias.sort(function (a, b) {
        if (b.criticos !== a.criticos) {
            return b.criticos - a.criticos;
        }
        if (b.atencao !== a.atencao) {
            return b.atencao - a.atencao;
        }
        return a.regiao.localeCompare(b.regiao, "pt-BR");
    });

    return {
        regiaoPrioritaria: prioritarias[0].regiao,
        regioes
    };
}

function calcularMediaCampo(registros, campo) {
    const valores = (registros || [])
        .map(registro => registro[campo])
        .filter(valor =>
            valor !== null &&
            valor !== undefined &&
            valor !== "" &&
            Number.isFinite(Number(valor))
        )
        .map(Number);

    if (valores.length === 0) {
        return null;
    }

    const soma = valores.reduce((total, valor) => total + valor, 0);

    return soma / valores.length;
}

function calcularMedianaCampo(registros, campo) {
    const valores = (registros || [])
        .map(registro => registro[campo])
        .filter(valor =>
            valor !== null &&
            valor !== undefined &&
            valor !== "" &&
            Number.isFinite(Number(valor))
        )
        .map(Number)
        .sort((a, b) => a - b);

    if (valores.length === 0) {
        return null;
    }

    const meio = Math.floor(valores.length / 2);
    if (valores.length % 2 === 0) {
        return (valores[meio - 1] + valores[meio]) / 2;
    }

    return valores[meio];
}

function consolidarMetricasServidor(registros) {
    return {
        latenciaTipicaMs: calcularMedianaCampo(registros, "net_latency_ms"),
        jitterTipicoMs: calcularMedianaCampo(registros, "net_jitter_ms"),
        mediaPerdaPct: calcularMediaCampo(registros, "perdaPacotesPercentual")
    };
}

async function carregarContextoAnalytics(empresaId, filtros) {
    const servidores = await buscarServidoresPorEmpresaERegiao(empresaId, filtros.regiao);
    const limitesPorServidor = await buscarLimitesRedePorServidor(empresaId, filtros.regiao);
    const dataPorServidor = {};
    let totalArquivosLidos = 0;
    let totalRegistrosLidos = 0;
    let dataMaisRecente = null;

    console.log("[S3] Servidores encontrados:", servidores.map(s => ({
        id: s.idServidor,
        hostname: s.hostname,
        mac: s.mac,
        regiao: s.regiao
    })));

    for (let i = 0; i < servidores.length; i += 1) {
        const servidor = servidores[i];
        const prefixo = `ouro/${empresaId}/${servidor.idServidor}/`;
        const arquivos = await listarObjetosS3(prefixo);
        const registros = [];

        console.log(`[S3] Prefixo ${prefixo} -> ${arquivos.length} arquivo(s):`, arquivos);

        for (let j = 0; j < arquivos.length; j += 1) {
            const registrosArquivo = await carregarRegistrosDoArquivo(arquivos[j]);

            totalArquivosLidos += 1;
            totalRegistrosLidos += registrosArquivo.length;

            for (let k = 0; k < registrosArquivo.length; k += 1) {
                const rawRegistro = registrosArquivo[k];
                const timestampBruto =
                    rawRegistro?.timestamp ??
                    rawRegistro?.data_hora ??
                    rawRegistro?.datetime ??
                    rawRegistro?.created_at;

                const registro = {
                    ...rawRegistro,
                    timestamp: timestampBruto,
                    idServidor: rawRegistro?.idServidor ?? servidor.idServidor,
                    hostname: rawRegistro?.hostname ?? servidor.hostname,
                    apelido: rawRegistro?.apelido ?? servidor.apelido,
                    regiao: rawRegistro?.regiao ?? servidor.regiao
                };

                if (!registroPertenceAoServidor(registro, servidor)) {
                    console.warn("[S3] Descartado por servidor:", {
                        arquivo: arquivos[j],
                        idServidor: servidor.idServidor,
                        hostname: servidor.hostname
                    });
                    continue;
                }

                const timestamp = parseTimestamp(registro.timestamp);
                if (!timestamp) {
                    console.warn("[S3] Descartado por timestamp inválido:", {
                        arquivo: arquivos[j],
                        rawTimestamp: registro.timestamp
                    });
                    continue;
                }

                if (!dataMaisRecente || timestamp > dataMaisRecente) {
                    dataMaisRecente = timestamp;
                }

                registros.push({
                    timestamp,
                    idServidor: servidor.idServidor,
                    regiao: servidor.regiao,
                    apelido: servidor.apelido,
                    hostname: servidor.hostname,
                    net_latency_ms: toNumber(
                        registro.net_latency_ms ?? registro.latencia_ms ?? registro.latencia
                    ),
                    net_jitter_ms: toNumber(
                        registro.net_jitter_ms ?? registro.jitter_ms ?? registro.jitter
                    ),
                    network_packet_loss_percentage: toNumber(
                        registro.network_packet_loss_percentage ?? registro.perda_pacotes_pct ?? registro.perda
                    ),
                    net_packets_recv: toNumber(registro.net_packets_recv),
                    net_packets_sent: toNumber(registro.net_packets_sent),
                    net_drops_in: toNumber(registro.net_drops_in),
                    net_drops_out: toNumber(registro.net_drops_out),
                    net_errors_in: toNumber(registro.net_errors_in),
                    net_errors_out: toNumber(registro.net_errors_out)
                });
            }
        }

        registros.sort(function (a, b) {

            
            return a.timestamp.getTime() - b.timestamp.getTime();
        });
        dataPorServidor[String(servidor.idServidor)] = registros;
    }

    const intervalo = construirIntervalo(filtros, dataMaisRecente || new Date());
    const registrosFiltrados = [];
    const servidoresAnalise = [];

    for (let i = 0; i < servidores.length; i += 1) {
        const servidor = servidores[i];
        const idServidor = String(servidor.idServidor);
        const registrosServidor = (dataPorServidor[idServidor] || []).filter(function (registro) {
            return registro.timestamp >= intervalo.inicio && registro.timestamp <= intervalo.fim;
        });

        const registrosComDelta = [];
        for (let j = 0; j < registrosServidor.length; j += 1) {
            const atual = registrosServidor[j];
            const anterior = j > 0 ? registrosServidor[j - 1] : null;

            const enriquecido = {
                timestamp: atual.timestamp,
                idServidor: atual.idServidor,
                regiao: atual.regiao,
                apelido: atual.apelido,
                hostname: atual.hostname,
                net_latency_ms: atual.net_latency_ms,
                net_jitter_ms: atual.net_jitter_ms,
                network_packet_loss_percentage: atual.network_packet_loss_percentage,
                delta_packets_recv: anterior ? calcularDelta(atual.net_packets_recv, anterior.net_packets_recv) : 0,
                delta_packets_sent: anterior ? calcularDelta(atual.net_packets_sent, anterior.net_packets_sent) : 0,
                delta_drops_in: anterior ? calcularDelta(atual.net_drops_in, anterior.net_drops_in) : 0,
                delta_drops_out: anterior ? calcularDelta(atual.net_drops_out, anterior.net_drops_out) : 0,
                delta_errors_in: anterior ? calcularDelta(atual.net_errors_in, anterior.net_errors_in) : 0,
                delta_errors_out: anterior ? calcularDelta(atual.net_errors_out, anterior.net_errors_out) : 0
            };

            enriquecido.perdaPacotesPercentual = calcularPercentualPerda(enriquecido);
            registrosComDelta.push(enriquecido);
            registrosFiltrados.push(enriquecido);
        }

        const limitesServidor =
            limitesPorServidor[String(servidor.idServidor)] || {
                atencao: { latencia: null, perda: null, jitter: null },
                critico: { latencia: null, perda: null, jitter: null }
            };
        const metricas = consolidarMetricasServidor(registrosComDelta);
        const classificacao = obterEstadoPorRegra(metricas, limitesServidor);

        servidoresAnalise.push({
            idServidor: servidor.idServidor,
            apelido: servidor.apelido,
            hostname: servidor.hostname,
            regiao: servidor.regiao,
            estadoRede: classificacao.estado,
            metricasEstouradas: classificacao.metricas,
            limites: limitesServidor,
            metricas,
            series: registrosComDelta.map(function (item) {
                return {
                    timestamp: item.timestamp,
                    latencia: item.net_latency_ms,
                    jitter: item.net_jitter_ms,
                    perda: item.perdaPacotesPercentual
                };
            })
        });
    }

    const prioridadeRegional = consolidarPrioridadeRegional(servidoresAnalise);
    const limitesContexto = consolidarLimitesContexto(servidoresAnalise);


    console.log("[S3] Resumo contexto:", {
    granularidade: filtros.granularidade,
    inicio: intervalo.inicio,
    fim: intervalo.fim,
    totalArquivosLidos,
    totalRegistrosLidos,
    totalFiltrados: registrosFiltrados.length,
    porServidor: Object.fromEntries(
        Object.entries(dataPorServidor).map(([id, arr]) => [id, arr.length])
    )
});

    return {
        empresaId,
        filtrosAplicados: {
            regiao: filtros.regiao,
            granularidade: filtros.granularidade,
            dataInicio: intervalo.inicio,
            dataFim: intervalo.fim,
            referencia: dataMaisRecente || intervalo.fim
        },
        totalArquivosLidos,
        totalRegistrosLidos,
        registros: registrosFiltrados,
        servidores: servidoresAnalise,
        prioridadeRegional,
        limitesContexto
    };
}

async function listarServidores(empresaId, filtros) {
    const contexto = await carregarContextoAnalytics(empresaId, filtros);
    return contexto.servidores.map(function (servidor) {
        return {
            idServidor: servidor.idServidor,
            apelido: servidor.apelido,
            hostname: servidor.hostname,
            regiao: servidor.regiao,
            estadoRede: servidor.estadoRede,
            metricasEstouradas: servidor.metricasEstouradas,
            limites: servidor.limites,
            latenciaTipicaMs: Number((servidor.metricas.latenciaTipicaMs || 0).toFixed(2)),
            jitterTipicoMs: Number((servidor.metricas.jitterTipicoMs || 0).toFixed(2)),
            perdaMediaPct: Number((servidor.metricas.mediaPerdaPct || 0).toFixed(2))
        };
    });
}

async function buscarPriorizacaoRegioes(empresaId, filtros) {
    const filtrosLocais = {
        regiao: "todas",
        granularidade: filtros.granularidade,
        dataInicio: filtros.dataInicio,
        dataFim: filtros.dataFim
    };
    const contexto = await carregarContextoAnalytics(empresaId, filtrosLocais);
    return contexto.prioridadeRegional;
}

async function buscarKpis(empresaId, filtros) {
    const contexto = await carregarContextoAnalytics(empresaId, filtros);
    const servidores = contexto.servidores;
    const registros = contexto.registros;

    const criticos = servidores.filter(function (s) { return s.estadoRede === "CRITICO"; });
    const atencao = servidores.filter(function (s) { return s.estadoRede === "ATENCAO"; });
    const ok = servidores.filter(function (s) { return s.estadoRede === "OK"; });

    const perdas = registros.map(function (r) { return r.perdaPacotesPercentual; });
    const jitters = registros.map(function (r) { return r.net_jitter_ms; });

    const previsoes = atencao
        .map(function (servidor) { return gerarPrevisaoCriticidade(servidor); })
        .filter(Boolean)
        .sort(function (a, b) { return a.minutosParaCritico - b.minutosParaCritico; })
        .slice(0, 5);

    let cardPrioridade;
    if (criticos.length > 0) {
        cardPrioridade = {
            tipo: "CRITICO",
            titulo: "Prioridade de Rede",
            subtitulo: "Servidores críticos na região",
            valor: criticos.length,
            badge: "Críticos",
            detalhes: criticos.map(function (s) {
                return {
                    servidor: s.apelido || s.hostname || `Servidor ${s.idServidor}`,
                    metricasEstouradas: s.metricasEstouradas
                };
            })
        };
    } else if (atencao.length > 0) {
        cardPrioridade = {
            tipo: "ATENCAO",
            titulo: "Predição de criticidade",
            subtitulo: "Sem críticos agora, mas com risco de elevação",
            valor: atencao.length,
            badge: "Em atenção",
            detalhes: previsoes
        };
    } else {
        cardPrioridade = {
            tipo: "OK",
            titulo: "Rede estável",
            subtitulo: "Sem servidores críticos ou em atenção",
            valor: ok.length,
            badge: "OK",
            detalhes: []
        };
    }

    const dataInicioIso = contexto.filtrosAplicados.dataInicio instanceof Date
        ? contexto.filtrosAplicados.dataInicio.toISOString()
        : null;
    const dataFimIso = contexto.filtrosAplicados.dataFim instanceof Date
        ? contexto.filtrosAplicados.dataFim.toISOString()
        : null;

    return {
        cardPrioridade,
        totalCriticos: criticos.length,
        totalAtencao: atencao.length,
        totalOk: ok.length,
        taxaPacotesPerdidosPct: Number(media(perdas).toFixed(2)),
        variacaoAtrasosMs: Number(mediana(jitters).toFixed(2)),
        prioridadeRegional: contexto.prioridadeRegional,
        filtros: {
            regiao: contexto.filtrosAplicados.regiao,
            granularidade: contexto.filtrosAplicados.granularidade,
            dataInicio: dataInicioIso,
            dataFim: dataFimIso
        }
    };
}

async function buscarEvolucaoTrafego(empresaId, filtros) {
    const contexto = await carregarContextoAnalytics(empresaId, filtros);
    const buckets = {};

    for (let i = 0; i < contexto.registros.length; i += 1) {
        const registro = contexto.registros[i];
        const bucket = bucketTemporal(registro.timestamp, filtros.granularidade);

        if (!buckets[bucket.chave]) {
            buckets[bucket.chave] = {
                horario: bucket.label,
                ordem: bucket.ordem,
                jitter: [],
                perda: []
            };
        }

        buckets[bucket.chave].jitter.push(toNumber(registro.net_jitter_ms));
        buckets[bucket.chave].perda.push(toNumber(registro.perdaPacotesPercentual));
    }

    const serieTemporal = Object.keys(buckets)
        .map(function (chave) {
            const item = buckets[chave];
            return {
                horario: item.horario,
                jitterTipicoMs: Number(mediana(item.jitter).toFixed(2)),
                perdaPacotesPct: Number(media(item.perda).toFixed(2)),
                ordem: item.ordem
            };
        })
        .sort(function (a, b) {
            return a.ordem - b.ordem;
        });

    const historico = serieTemporal.map(function (item) {
        return {
            horario: item.horario,
            jitterTipicoMs: item.jitterTipicoMs,
            perdaPacotesPct: item.perdaPacotesPct
        };
    });

    const previsaoPontos = Math.min(4, Math.max(0, historico.length));
    const previsaoJitter = gerarPredicaoLinear(historico.map(function (item) { return item.jitterTipicoMs; }), previsaoPontos);
    const previsaoPerda = gerarPredicaoLinear(historico.map(function (item) { return item.perdaPacotesPct; }), previsaoPontos);
    const limites = contexto.limitesContexto || { jitter: {}, perda: {} };

    const predicao = [];
    for (let i = 0; i < previsaoPontos; i += 1) {
        const statusJitter = classificarValorPorLimite(
            previsaoJitter[i],
            limites.jitter && limites.jitter.atencao,
            limites.jitter && limites.jitter.critico
        );

        const statusPerda = classificarValorPorLimite(
            previsaoPerda[i],
            limites.perda && limites.perda.atencao,
            limites.perda && limites.perda.critico
        );

        const statusGeral = classificarStatusPorOrdem([statusJitter, statusPerda]);
        predicao.push({
            horario: `P+${i + 1}`,
            jitterTipicoMs: previsaoJitter[i],
            perdaPacotesPct: previsaoPerda[i],
            statusJitter,
            statusPerda,
            statusGeral,
            statusLabel: statusPredicaoParaLabel(statusGeral)
        });
    }

    return {
        historico,
        predicao,
        ancoraIndex: historico.length > 0 ? historico.length - 1 : null,
        limitesRede: contexto.limitesContexto,
        legenda: {
            OK: "Estável",
            ATENCAO: "Atenção",
            CRITICO: "Crítico"
        }
    };
}

async function buscarTopServidores(empresaId, filtros) {
    const contexto = await carregarContextoAnalytics(empresaId, filtros);
    return contexto.servidores
        .map(function (servidor) {
            const critico = (servidor.limites && servidor.limites.critico) || {};
            const limiteLatencia = limiteNumerico(critico.latencia) || 0;
            const limiteJitter = limiteNumerico(critico.jitter) || 0;
            const limitePerda = limiteNumerico(critico.perda) || 0;

            const riscoLatencia = limiteLatencia > 0 ? servidor.metricas.latenciaTipicaMs / limiteLatencia : 0;
            const riscoJitter = limiteJitter > 0 ? servidor.metricas.jitterTipicoMs / limiteJitter : 0;
            const riscoPerda = limitePerda > 0 ? servidor.metricas.mediaPerdaPct / limitePerda : 0;
            const risco = Math.max(riscoLatencia, riscoJitter, riscoPerda);
            const gargaloMs = Math.max(servidor.metricas.latenciaTipicaMs, servidor.metricas.jitterTipicoMs);
            const nomeServidor = servidor.apelido || servidor.hostname || `Servidor ${servidor.idServidor}`;

            return {
                servidor: nomeServidor,
                regiao: servidor.regiao,
                estadoRede: servidor.estadoRede,
                metricasEstouradas: servidor.metricasEstouradas,
                latenciaTipicaMs: Number((servidor.metricas.latenciaTipicaMs || 0).toFixed(2)),
                jitterTipicoMs: Number((servidor.metricas.jitterTipicoMs || 0).toFixed(2)),
                perdaMediaPct: Number((servidor.metricas.mediaPerdaPct || 0).toFixed(2)),
                riscoRelativo: Number(risco.toFixed(3)),
                gargaloMs: Number(gargaloMs.toFixed(2)),
                consumoTotal: Number(gargaloMs.toFixed(2))
            };
        })
        .sort(function (a, b) {
            if (b.gargaloMs !== a.gargaloMs) {
                return b.gargaloMs - a.gargaloMs;
            }

            return String(a.servidor).localeCompare(String(b.servidor), "pt-BR");
        });
}

async function buscarDadosS3(empresaId, filtros) {
    const contexto = await carregarContextoAnalytics(empresaId, filtros);
    const perdas = contexto.registros.map(function (r) { return r.perdaPacotesPercentual; });
    const jitters = contexto.registros.map(function (r) { return r.net_jitter_ms; });
    const latencias = contexto.registros.map(function (r) { return r.net_latency_ms; });

    const pad = function (n) { return String(n).padStart(2, "0"); };
    const registrosFormatados = (contexto.registros || []).map(function (r) {
        const dt = r.timestamp instanceof Date ? r.timestamp : parseTimestamp(r.timestamp);
        const timestampStr = dt
            ? `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())} ${pad(dt.getHours())}:${pad(dt.getMinutes())}:${pad(dt.getSeconds())}`
            : String(r.timestamp || "");

        return {
            timestamp: timestampStr,
            idServidor: r.idServidor,
            hostname: r.hostname || r.apelido || `Servidor ${r.idServidor}`,
            apelido: r.apelido || "",
            regiao: r.regiao || "",
            net_latency_ms: toNumber(r.net_latency_ms),
            net_jitter_ms: toNumber(r.net_jitter_ms),
            network_packet_loss_percentage: toNumber(r.perdaPacotesPercentual)
        };
    });

    const dataInicioIso = contexto.filtrosAplicados.dataInicio instanceof Date
        ? contexto.filtrosAplicados.dataInicio.toISOString()
        : null;
    const dataFimIso = contexto.filtrosAplicados.dataFim instanceof Date
        ? contexto.filtrosAplicados.dataFim.toISOString()
        : null;
    const referenciaIso = contexto.filtrosAplicados.referencia instanceof Date
        ? contexto.filtrosAplicados.referencia.toISOString()
        : null;

    return {
        filtros: {
            regiao: contexto.filtrosAplicados.regiao,
            granularidade: contexto.filtrosAplicados.granularidade,
            dataInicio: dataInicioIso,
            dataFim: dataFimIso,
            referencia: referenciaIso
        },
        totalArquivosLidos: contexto.totalArquivosLidos,
        totalRegistrosLidos: contexto.totalRegistrosLidos,
        totalRegistrosFiltrados: contexto.registros.length,
        prioridadeRegional: contexto.prioridadeRegional,
        resumo: {
            perdaMediaPct: Number(media(perdas).toFixed(2)),
            jitterTipicoMs: Number(mediana(jitters).toFixed(2)),
            latenciaTipicaMs: Number(mediana(latencias).toFixed(2))
        },
        registros: registrosFormatados
    };
}

module.exports = {
    PERIODO_VALIDOS,
    GRANULARIDADES_VALIDAS,
    buscarKpis,
    buscarEvolucaoTrafego,
    buscarTopServidores,
    buscarLimitesRedePorServidor,
    buscarDadosS3,
    listarServidores,
    buscarPriorizacaoRegioes,
    buscarServidoresPorEmpresaERegiao
};