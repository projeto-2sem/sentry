var dashboardModel = require("../models/dashboardBrunoModel");

function buscarAlertas(req, res) {

    dashboardModel.buscarAlertas()
        .then(function (resultado) {
            res.json(resultado);
        })
        .catch(function (erro) {
            console.log(erro);
            console.log("Houve um erro ao buscar os alertas do dashboard:", erro.sqlMessage);
            res.status(500).json(erro.sqlMessage);
        });

}

module.exports = {
    buscarAlertas
};