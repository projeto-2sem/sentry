var ambiente_processo = 'desenvolvimento';
// var ambiente_processo = 'desenvolvimento';

var caminho_env = ambiente_processo === 'producao' ? '.env' : '.env.dev';

require("dotenv").config({ path: caminho_env });

var express = require("express");
var cors = require("cors");
var path = require("path");

var PORTA_APP = process.env.APP_PORT;
var HOST_APP = process.env.APP_HOST;

var app = express();

var indexRouter = require("./src/routes/index");
var usuarioRouter = require("./src/routes/usuarios");
var servidoresRouter = require("./src/routes/servidores");
var empresaRouter = require("./src/routes/empresa");
var emailRouter = require("./src/routes/email");
var contatoRoutes = require("./src/routes/contato");
var dashboardBrunoRouter = require("./src/routes/dashboardBruno");
var analyticsRouter = require("./src/routes/analytics");

app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, "public")));

app.use(cors());

app.use("/", indexRouter);
app.use("/usuarios", usuarioRouter);
app.use("/servidores", servidoresRouter);
app.use("/empresa", empresaRouter);
app.use("/email", emailRouter);
app.use("/contato", contatoRoutes);
app.use("/analytics", analyticsRouter);

// Dashboard do Bruno
app.use("/dashboardBruno", dashboardBrunoRouter);

app.listen(PORTA_APP, function () {
    console.log(`
    ##   ##  ######   #####             ####       ##     ######     ##              ##  ##    ####    ######
    ##   ##  ##       ##  ##            ## ##     ####      ##      ####             ##  ##     ##         ##
    ##   ##  ##       ##  ##            ##  ##   ##  ##     ##     ##  ##            ##  ##     ##        ##
    ## # ##  ####     #####    ######   ##  ##   ######     ##     ######   ######   ##  ##     ##       ##
    #######  ##       ##  ##            ##  ##   ##  ##     ##     ##  ##            ##  ##     ##      ##
    ### ###  ##       ##  ##            ## ##    ##  ##     ##     ##  ##             ####      ##     ##
    ##   ##  ######   #####             ####     ##  ##     ##     ##  ##              ##      ####    ######

    Servidor do seu site já está rodando!
    Acesse: http://${HOST_APP}:${PORTA_APP}

    Ambiente: ${process.env.AMBIENTE_PROCESSO}
    `);
});