function preverProximo(lista) {
    let n = lista.length;

    if (n == 0) return 0;
    if (n == 1) return lista[0];

    let somaX = 0, somaY = 0, somaXY = 0, somaXX = 0;

    for (let i = 0; i < n; i++) {
        somaX += i;
        somaY += lista[i];
        somaXY += i * lista[i];
        somaXX += i * i;
    }

    let b = (n * somaXY - somaX * somaY) / (n * somaXX - somaX * somaX);
    let a = (somaY - b * somaX) / n;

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