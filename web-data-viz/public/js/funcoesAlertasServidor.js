function preverProximo(lista) {
    let n = lista.length;

    if (n == 0) return 0;
    if (n == 1) return lista[0];

    let somaP = 0;
    let somaV = 0;
    let somaPxV = 0;
    let somaPxP = 0;

    for (let i = 0; i < n; i++) {
        somaP += i;
        somaV += lista[i];
        somaPxV += i * lista[i];
        somaPxP += i * i;
    }

    let b = (n * somaPxV - somaP * somaV) / (n * somaPxP - somaP * somaP);
    let a = (somaV - b * somaP) / n;

    return Math.max(0, Math.round(a + b * n));
}

function calcularMediana(lista) {
    if (lista.length === 0) return 0;

    const ordenada = [...lista].sort((a, b) => a - b);
    const meio = Math.floor(ordenada.length / 2);

    if (ordenada.length % 2 === 0) {
        return (ordenada[meio - 1] + ordenada[meio]) / 2;
    }
    return ordenada[meio];
}

function diaAtual(){
    const dataAtual = new Date()
    const dia = dataAtual.getDate()
    const mes = dataAtual.getMonth() + 1
    const ano = dataAtual.getFullYear()
    return dia + "/" + mes + "/" + ano;
}