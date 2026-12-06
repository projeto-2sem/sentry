var express = require("express");
var router = express.Router();

var dashboardBrunoController = require("../controllers/dashboardBrunoController");

router.get("/alertas", dashboardBrunoController.buscarAlertas);

module.exports = router;