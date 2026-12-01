function diaAtual() {
    const dataAtual = new Date()
    const dia = dataAtual.getDate()
    const mes = dataAtual.getMonth() + 1
    const ano = dataAtual.getFullYear()
    return dia + "/" + mes + "/" + ano;
}

function escreverNavbar(cargo) {
    if (cargo.toLowerCase() == "gestor") {
        document.getElementById("navbar-server").style.display = "none";
        document.getElementById("navbar-server-predict").style.display = "none";


    } else {
        document.getElementById("navbar-server-alertas").style.display = "none";
        document.getElementById("navbar-alertas-visao").style.display = "none";

    }

    document.getElementById("nome_usuario").innerText = sessionStorage.NOME_USUARIO || "Usuário";
    document.getElementById("cargo_usuario").innerText = sessionStorage.CARGO == "gestor" ? "Gestor" : "Analista";

    if (sessionStorage.NOME_USUARIO) {
        let sigla = sessionStorage.NOME_USUARIO.split(" ");
        sigla = sigla[0][0] + (sigla[1] ? sigla[1][0] : "S");
        document.getElementById("siglas_usuario").innerText = sigla || "";
    }

}