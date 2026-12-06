var express = require("express");
var router = express.Router();

var dashboardController = require("../controllers/dashboardController");

router.get("/alertas", dashboardController.buscarAlertas);

module.exports = router;