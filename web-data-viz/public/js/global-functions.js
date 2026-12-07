function diaAtual() {
    const dataAtual = new Date()
    const dia = dataAtual.getDate()
    const mes = dataAtual.getMonth() + 1
    const ano = dataAtual.getFullYear()
    return dia + "/" + mes + "/" + ano;
}

function escreverNavbar(cargo) {
    if (cargo.toLowerCase() == "gestor") {
        document.getElementById("navbar_servidores").style.display = "none";

        document.getElementById("mobile_servidores").style.display = "none";
    } else {
        document.getElementById("navbar_incidentes").style.display = "none";
        document.getElementById("navbar_rede").style.display = "none";
        document.getElementById("navbar_equipe").style.display = "none";

        document.getElementById("mobile_incidentes").style.display = "none";
        document.getElementById("mobile_rede").style.display = "none";
        document.getElementById("mobile_equipe").style.display = "none";

    }

    document.getElementById("nome_usuario").innerText = sessionStorage.NOME_USUARIO || "Usuário";
    document.getElementById("cargo_usuario").innerText = sessionStorage.CARGO == "gestor" ? "Gestor" : "Analista";

    if (sessionStorage.NOME_USUARIO) {
        let sigla = sessionStorage.NOME_USUARIO.split(" ");
        sigla = sigla[0][0] + (sigla[1] ? sigla[1][0] : "S");
        document.getElementById("siglas_usuario").innerText = sigla || "";
    }

}