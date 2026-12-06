var usuarioModel = require("../models/usuarioModel");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt")

async function autenticar(req, res) {
    var email = req.body.emailServer;
    var senha = req.body.senhaServer;

    if (email == undefined) {
        res.status(400).send("Seu email está undefined!");
    } else if (senha == undefined) {
        res.status(400).send("Sua senha está indefinida!");
    } else {

        usuarioModel.autenticar(email)
            .then(
                async function (resultadoAutenticar) {
                    console.log(`\nResultados encontrados: ${resultadoAutenticar.length}`);
                    console.log(`Resultados: ${JSON.stringify(resultadoAutenticar)}`); // transforma JSON em String

                    if (resultadoAutenticar.length == 1) {
                        console.log(resultadoAutenticar);

                        const verificar = await bcrypt.compare(senha, String(resultadoAutenticar[0].senha))

                        // aqui é aonde o token do jwt é criado, usando a fução sign e os parametros do usuario
                        // ele tambem coloca um limite de tempo para o token, e utiliza a chave secreta do .env para criar o token
                        if(verificar){
                            var tokenServer = jwt.sign(
                            {
                                id: resultadoAutenticar[0].idUsuario,
                                username: resultadoAutenticar[0].nome,
                                email: resultadoAutenticar[0].email,
                                empresaId: resultadoAutenticar[0].fkEmpresa
                            },
                            process.env.JWT_SECRET,
                            { expiresIn: "2h" }
                        );
                        }else{
                            return res.status(403).send("Email e/ou senha inválido(s)");
                        }

                        res.json({
                            token: tokenServer,
                            id: resultadoAutenticar[0].idUsuario,
                            email: resultadoAutenticar[0].email,
                            nome: resultadoAutenticar[0].nome,  
                            empresaId: resultadoAutenticar[0].fkEmpresa,
                            cargo: resultadoAutenticar[0].nomeCargo,
                            // aquarios: resultadoAquarios
                        });
                        //     } else {
                        //         res.status(204).json({ aquarios: [] });
                        //     }
                        // })
                    } else if (resultadoAutenticar.length == 0) {
                        res.status(403).send("Email e/ou senha inválido(s)");
                    } else {
                        res.status(403).send("Mais de um usuário com o mesmo login e senha!");
                    }
                }
            ).catch(
                function (erro) {
                    console.log(erro);
                    console.log("\nHouve um erro ao realizar o login! Erro: ", erro.sqlMessage);
                    res.status(500).json(erro.sqlMessage);
                }
            );
    }

}

async function cadastrar(req, res) {
    // Crie uma variável que vá recuperar os valores do arquivo cadastro.html
    var nome = req.body.nomeServer;
    var email = req.body.emailServer;
    var senha = req.body.senhaServer;
    var empresa = req.body.empresaServer;
    var cargo = req.body.cargoServer;

    // Faça as validações dos valores
    if (nome == undefined) {
        res.status(400).send("Seu nome está undefined!");
    } else if (email == undefined) {
        res.status(400).send("Seu email está undefined!");
    } else if (senha == undefined) {
        res.status(400).send("Sua senha está undefined!");
    } else if (empresa == undefined) {
        res.status(400).send("Sua empresa está undefined!");
    } else if (cargo == undefined) {
        res.status(400).send("Seu cargo está undefined!");
    } else {

        const hash = await bcrypt.hash(senha,10)

        // Passe os valores como parâmetro e vá para o arquivo usuarioModel.js
        console.log("Senha original:", senha);
        console.log("Senha com hash:", hash);
        usuarioModel.cadastrar(nome, email, hash, empresa, cargo)
            .then(
                function (resultado) {
                    res.json(resultado);
                }
            ).catch(
                function (erro) {
                    console.log(erro);
                    console.log(
                        "\nHouve um erro ao realizar o cadastro! Erro: ",
                        erro.sqlMessage
                    );
                    res.status(500).json(erro.sqlMessage);
                }
            );
    }
}

function codigoUsado(req, res) {
    // Crie uma variável que vá recuperar os valores do arquivo cadastro.html
    var codigo = req.body.codigoServer;

    // Faça as validações dos valores
    if (codigo == undefined) {
        res.status(400).send("Seu código está undefined!");

    } else {
        // Passe os valores como parâmetro e vá para o arquivo usuarioModel.js
        
        usuarioModel.codigoUsado(codigo)
            .then(
                function (resultado) {
                    
                    res.json(resultado);
                }
            ).catch(
                function (erro) {
                    
                    console.log(erro);
                    console.log(
                        "\nHouve um erro ao realizar o cadastro! Erro: ",
                        erro.sqlMessage
                    );
                    res.status(500).json(erro.sqlMessage);
                }
            );
    }
}

function verificarCodigo(req, res) {
    // Crie uma variável que vá recuperar os valores do arquivo cadastro.html
    var codigo = req.body.codigoServer;

    // Faça as validações dos valores
    if (codigo == undefined) {
        res.status(400).send("Seu código está undefined!");

    } else {
        // Passe os valores como parâmetro e vá para o arquivo usuarioModel.js
        
        usuarioModel.verificarCodigo(codigo)
            .then(
                function (resultado) {
                    
                    res.json(resultado);
                }
            ).catch(
                function (erro) {
                    
                    console.log(erro);
                    console.log(
                        "\nHouve um erro ao realizar o cadastro! Erro: ",
                        erro.sqlMessage
                    );
                    res.status(500).json(erro.sqlMessage);
                }
            );
    }
}

function verificarEmail(req, res) {
    // Crie uma variável que vá recuperar os valores do arquivo cadastro.html
    var email = req.params.emailServer;

    // Faça as validações dos valores
    if (email == undefined) {
        res.status(400).send("Seu email está undefined!");

    } else {
        // Passe os valores como parâmetro e vá para o arquivo usuarioModel.js
        
        usuarioModel.verificarEmail(email)
            .then(
                function (resultado) {
                    
                    res.json(resultado);
                }
            ).catch(
                function (erro) {
                    
                    console.log(erro);
                    console.log(
                        "\nHouve um erro ao realizar o cadastro! Erro: ",
                        erro.sqlMessage
                    );
                    res.status(500).json(erro.sqlMessage);
                }
            );
    }
}

async function trocarSenha(req, res) {
    // Crie uma variável que vá recuperar os valores do arquivo cadastro.html
    var id = req.body.idServer;
    var senha = req.body.senhaServer;

    // Faça as validações dos valores
    if (id == undefined) {
        res.status(400).send("Seu id está undefined!");
    } else if (senha == undefined) {
        res.status(400).send("Sua senha está undefined!");
    } else {
        const hash = await bcrypt.hash(senha,10)
        // Passe os valores como parâmetro e vá para o arquivo usuarioModel.js
        usuarioModel.trocarSenha(id, hash)
            .then(
                function (resultado) {
                    res.json(resultado);
                }
            ).catch(
                function (erro) {
                    console.log(erro);
                    console.log(
                        "\nHouve um erro ao realizar o cadastro! Erro: ",
                        erro.sqlMessage
                    );
                    res.status(500).json(erro.sqlMessage);
                }
            );
    }
}

function listarFuncionarios(req, res) {
    var empresaId = req.params.empresaId;

    if (empresaId == undefined) {
        res.status(400).send("Sua empresaId está undefined!");

    } else {
        
        usuarioModel.listarFuncionarios(empresaId)
            .then(
                function (resultado) {
                    
                    res.json(resultado);
                }
            ).catch(
                function (erro) {
                    
                    console.log(erro);
                    console.log(
                        "\nHouve um erro ao realizar listarFuncionarios",
                        erro.sqlMessage
                    );
                    res.status(500).json(erro.sqlMessage);
                }
            );
    }
}

function editarFuncionarios(req, res) {
    // Crie uma variável que vá recuperar os valores do arquivo cadastro.html
    var id = req.params.id;
    var nome = req.params.nome;
    var cargo = req.params.cargo;
console.log("aq")
    // Faça as validações dos valores
    if (id == undefined || nome == undefined || cargo == undefined) {
        res.status(400).send("Suas informações estão undefined!");

    } else {
        // Passe os valores como parâmetro e vá para o arquivo usuarioModel.js
        
        usuarioModel.editarFuncionarios(id, nome, cargo)
            .then(
                function (resultado) {
                    
                    res.json(resultado);
                }
            ).catch(
                function (erro) {
                    
                    console.log(erro);
                    console.log(
                        "\nHouve um erro ao realizar o cadastro! Erro: ",
                        erro.sqlMessage
                    );
                    res.status(500).json(erro.sqlMessage);
                }
            );
    }
}

function cadastrarCodigoFuncionario(req, res) {
    // Crie uma variável que vá recuperar os valores do arquivo cadastro.html
    var codigo = req.body.codigo;
    var empresa = req.body.empresaId;
    var cargo = req.body.areaServer;

    // Faça as validações dos valores
    if (codigo == undefined) {
        res.status(400).send("Seu código está undefined!");

    } else if (empresa == undefined) {
        res.status(400).send("Sua empresa está undefined!");

    } else if (cargo == undefined) {
        res.status(400).send("Seu cargo está undefined!");

    } else {
        // Passe os valores como parâmetro e vá para o arquivo usuarioModel.js
        
        usuarioModel.cadastrarCodigoFuncionario(codigo, empresa, cargo)
            .then(
                function (resultado) {
                    
                    res.json(resultado);
                }
            ).catch(
                function (erro) {
                    
                    console.log(erro);
                    console.log(
                        "\nHouve um erro ao realizar o cadastro! Erro: ",
                        erro.sqlMessage
                    );
                    res.status(500).json(erro.sqlMessage);
                }
            );
    }
}

module.exports = {
    autenticar,
    cadastrar,
    verificarEmail,
    trocarSenha,
    listarFuncionarios,
    editarFuncionarios,
    verificarCodigo,
    codigoUsado,
    cadastrarCodigoFuncionario
}