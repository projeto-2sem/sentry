const analyticsModel = require("../models/analyticsModel");

const GRANULARIDADES_VALIDAS = [
    "dia",
    "semana", "semanal",
    "mes", "mensal",
    "trimestral",
    "semestral",
    "ano", "anual"
];

function canonizarGranularidade(valor) {
    if (valor === "semanal") return "semana";
    if (valor === "mensal") return "mes";
    if (valor === "anual") return "ano";
    return valor;
}

function normalizarRegiao(regiao) {
    if (!regiao) {
        return { valor: "todas", invalida: false };
    }

    const texto = String(regiao).trim();
    const comparacao = texto.toLowerCase();

    if (comparacao === "" || comparacao === "todas" || comparacao === "todos") {
        return { valor: "todas", invalida: false };
    }

    if (comparacao === "sp" || comparacao === "sao paulo" || comparacao === "são paulo") {
        return { valor: "São Paulo", invalida: false };
    }

    if (comparacao === "sjc" || comparacao === "sao jose dos campos" || comparacao === "são josé dos campos") {
        return { valor: "São José dos Campos", invalida: false };
    }

    if (comparacao === "campinas") {
        return { valor: "Campinas", invalida: false };
    }

    return { valor: texto, invalida: false };
}

function normalizarGranularidade(granularidade, periodoLegado) {
    const valorBase = granularidade || periodoLegado || "mensal";
    const valor = String(valorBase).trim().toLowerCase();

    if (GRANULARIDADES_VALIDAS.indexOf(valor) === -1) {
        return { valor: null, invalida: true };
    }

    return { valor: canonizarGranularidade(valor), invalida: false };
}

function parseDataQuery(valor, fimDoDia) {
    if (!valor) {
        return null;
    }

    const texto = String(valor).trim();
    let data;

    if (/^\d{4}-\d{2}-\d{2}$/.test(texto)) {
        data = new Date(texto + (fimDoDia ? "T23:59:59.999" : "T00:00:00.000"));
    } else {
        data = new Date(texto);
    }

    if (Number.isNaN(data.getTime())) {
        return null;
    }

    return data;
}

function obterFiltrosAnalytics(req, res) {
    const regiao = normalizarRegiao(req.query.regiao);
    const granularidade = normalizarGranularidade(req.query.granularidade, req.query.periodo);
    const dataInicio = parseDataQuery(req.query.dataInicio, false);
    const dataFim = parseDataQuery(req.query.dataFim, true);

    if (regiao.invalida) {
        res.status(400).json({ erro: "Região inválida." });
        return null;
    }

    if (granularidade.invalida) {
        res.status(400).json({
            erro: "Granularidade inválida. Use: dia, semanal, mensal, trimestral, semestral ou anual."
        });
        return null;
    }

    if ((req.query.dataInicio && !dataInicio) || (req.query.dataFim && !dataFim)) {
        res.status(400).json({
            erro: "Data inválida. Use formato YYYY-MM-DD ou ISO válido."
        });
        return null;
    }

    if ((req.query.dataInicio && !req.query.dataFim) || (!req.query.dataInicio && req.query.dataFim)) {
        res.status(400).json({
            erro: "Envie dataInicio e dataFim juntos para aplicar intervalo explícito."
        });
        return null;
    }

    if (dataInicio && dataFim && dataInicio > dataFim) {
        res.status(400).json({
            erro: "Intervalo inválido: dataInicio deve ser menor ou igual a dataFim."
        });
        return null;
    }

    return {
        regiao: regiao.valor,
        granularidade: granularidade.valor,
        dataInicio: dataInicio,
        dataFim: dataFim
    };
}

function obterEmpresaId(req, res) {
    const empresaIdToken = req.user && req.user.empresaId;
    if (!empresaIdToken) {
        res.status(401).json({ erro: "Usuário não autenticado ou sessão expirada." });
        return null;
    }

    if (req.params && req.params.idEmpresa) {
        const empresaIdRota = Number(req.params.idEmpresa);
        if (Number.isNaN(empresaIdRota) || empresaIdRota <= 0) {
            res.status(400).json({ erro: "Parâmetro idEmpresa inválido." });
            return null;
        }

        if (Number(empresaIdToken) !== empresaIdRota) {
            res.status(403).json({ erro: "Acesso negado para a empresa solicitada." });
            return null;
        }
    }

    return Number(empresaIdToken);
}

async function listarServidores(req, res) {
    const empresaId = obterEmpresaId(req, res);
    if (!empresaId) return;

    const filtros = obterFiltrosAnalytics(req, res);
    if (!filtros) return;

    try {
        const resultado = await analyticsModel.listarServidores(empresaId, filtros);
        res.status(200).json(resultado || []);
    } catch (erro) {
        console.error("Erro ao listar servidores:", erro);
        res.status(500).json({ erro: "Erro ao listar servidores." });
    }
}

async function buscarPriorizacaoRegioes(req, res) {
    const empresaId = obterEmpresaId(req, res);
    if (!empresaId) return;

    const filtros = obterFiltrosAnalytics(req, res);
    if (!filtros) return;

    try {
        const resultado = await analyticsModel.buscarPriorizacaoRegioes(empresaId, filtros);
        res.status(200).json(resultado || {});
    } catch (erro) {
        console.error("Erro ao buscar priorização regional:", erro);
        res.status(500).json({ erro: "Erro ao buscar priorização regional." });
    }
}

async function buscarKpis(req, res) {
    const empresaId = obterEmpresaId(req, res);
    if (!empresaId) return;

    const filtros = obterFiltrosAnalytics(req, res);
    if (!filtros) return;

    try {
        const resultado = await analyticsModel.buscarKpis(empresaId, filtros);
        res.status(200).json(resultado || {});
    } catch (erro) {
        console.error("Erro ao buscar KPIs:", erro);
        res.status(500).json({ erro: "Erro ao buscar KPIs." });
    }
}

async function buscarEvolucaoTrafego(req, res) {
    const empresaId = obterEmpresaId(req, res);
    if (!empresaId) return;

    const filtros = obterFiltrosAnalytics(req, res);
    if (!filtros) return;

    try {
        const resultado = await analyticsModel.buscarEvolucaoTrafego(empresaId, filtros);
        res.status(200).json(resultado || []);
    } catch (erro) {
        console.error("Erro ao buscar evolução temporal:", erro);
        res.status(500).json([]);
    }
}

async function buscarTopServidores(req, res) {
    const empresaId = obterEmpresaId(req, res);
    if (!empresaId) return;

    const filtros = obterFiltrosAnalytics(req, res);
    if (!filtros) return;

    try {
        const resultado = await analyticsModel.buscarTopServidores(empresaId, filtros);
        res.status(200).json(resultado || []);
    } catch (erro) {
        console.error("Erro ao buscar top servidores:", erro);
        res.status(500).json({ erro: "Erro ao buscar ranking de gargalos." });
    }
}

async function buscarDadosS3(req, res) {
    const model = typeof analyticsModel !== "undefined"
        ? analyticsModel
        : require("../models/analyticsModel");

    const empresaId = obterEmpresaId(req, res);
    if (!empresaId) return;

    const filtros = obterFiltrosAnalytics(req, res);
    if (!filtros) return;

    try {
        const resultado = await model.buscarDadosS3(empresaId, filtros);
        res.status(200).json(resultado || {});
    } catch (erro) {
        console.error("Erro ao buscar dados do S3:", erro);
        res.status(500).json({ erro: "Erro ao buscar dados do S3." });
    }
}

async function buscarLimites(req, res) {
    const empresaId = obterEmpresaId(req, res);
    if (!empresaId) return;

    const filtros = obterFiltrosAnalytics(req, res);
    if (!filtros) return;

    try {
        const regiaoFiltro = filtros.regiao === "todas" ? null : filtros.regiao;
        const resultado = await analyticsModel.buscarLimitesRedePorServidor(empresaId, regiaoFiltro);
        res.status(200).json(resultado || {});
    } catch (erro) {
        console.error("Erro ao buscar limites de rede:", erro);
        res.status(500).json({ erro: "Erro ao buscar limites de rede." });
    }
}

module.exports = {
    listarServidores,
    buscarPriorizacaoRegioes,
    buscarLimites,
    buscarKpis,
    buscarEvolucaoTrafego,
    buscarTopServidores,
    buscarDadosS3,
};