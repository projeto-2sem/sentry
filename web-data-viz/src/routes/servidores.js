var express = require("express");
var router = express.Router();
var validarJWT=require("../autorizacao/auth")

var servidorController = require("../controllers/servidorController")
// por enquanto essa é a unica parte do codigo que utiliza realmente o jwt, aqui ele faz a verificação do token enviado pelo front
// para validar a requisição, ou seja, caso o usuario tente trocar de token para acessar a conta de outra pessoa, ele vai barrar por aqui
// notem que por exemplo na função deletar é chamado o auth antes, que chama o arquivo de autorização para validar
// caso o token nao valide, ele nao consegue proceguir com a requisição
const auth = require("../autorizacao/auth");

router.get("/listar/:idEmpresa", function (req, res) {
    servidorController.listar(req, res);
});

router.get("/listarSO", function (req, res) {
    servidorController.listarSO(req, res);
});

router.delete("/deletar/:idServer",auth , function (req, res) {
    servidorController.deletar(req, res);
});

router.post("/editar/:idServer",validarJWT, function (req, res) {
    servidorController.editar(req, res);
});

router.post("/adicionar",validarJWT, function(req, res){
    servidorController.adicionar(req, res);
});

router.get("/bucarS3/:vetorId",validarJWT,function (req, res) {
    servidorController.buscarS3(req, res);
});

router.get("/:idServidor/processos", validarJWT, function (req, res) {
    servidorController.buscarProcessosAlerta(req, res);
});

router.get("/predicao/:idEmpresa/:idServidor", function (req, res) {
    servidorController.buscarPredicaoBucket(req, res);
});



router.get('/:idServidor/alertas', servidorController.buscarAlertasK);

router.get('/:idServidor/alertas-componentes', function (req, res) {
    servidorController.buscarAlertasPorComponente(req, res);
});

module.exports = router;