import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import * as bcrypt from "bcrypt";

import { categorias } from "./seed-data/categorias";
import { usuarios, senhaPadrao } from "./seed-data/usuarios";
import { lojas } from "./seed-data/lojas";
import { produtos } from "./seed-data/produtos";
import { copiarImagem } from "./seed-utils/imagens";

const prisma = new PrismaClient();

const idsUsuarios = new Map<string, number>();

const lojasCadastradas = new Map<
    string,
    { id: number; user_id: number }
>();

const produtosCadastrados: {
    id: number;
    slug: string;
    proprietarioId: number;
}[] = [];

const imagensCompartilhadas: Record<string, string> = {
    "mouse-sem-fio": "mouse-gamer",
    "mouse-optico": "mouse-gamer",
    "teclado-rgb": "teclado",
    "teclado-compacto": "teclado",
    "monitor-27": "monitor",
    "notebook-16gb": "notebook-8gb",
    "ssd-512": "ssd-256",
    "ssd-1tb": "ssd-256",
    "ram-16gb": "ram-8gb",
    "smartphone-256": "smartphone-128"
};

// CATEGORIAS E SUBCATEGORIAS

async function cadastrarCategorias() {
    for (const categoria of categorias) {
        let categoriaPai = await prisma.categories.findFirst({
            where: {
                name: categoria.name,
                parent_category_id: null
            }
        });

        if (!categoriaPai) {
            categoriaPai = await prisma.categories.create({
                data: {
                    name: categoria.name,
                    icon_url: categoria.icon_url
                }
            });
        }

        for (const subcategoria of categoria.subcategorias) {
            const existente = await prisma.categories.findFirst({
                where: {
                    name: subcategoria,
                    parent_category_id: categoriaPai.id
                }
            });

            if (!existente) {
                await prisma.categories.create({
                    data: {
                        name: subcategoria,
                        parent_category_id: categoriaPai.id
                    }
                });
            }
        }
    }

    console.log("Categorias e subcategorias cadastradas!");
}

// USUÁRIOS E AVATARES

async function cadastrarUsuarios() {
    const passwordHash = await bcrypt.hash(senhaPadrao, 10);

    for (const usuario of usuarios) {
        const avatarUrl = await copiarImagem(
            "avatars",
            usuario.avatar
        );

        const usuarioCadastrado = await prisma.user.upsert({
            where: {
                email: usuario.email
            },
            update: {
                profile_picture_url: avatarUrl
            },
            create: {
                name: usuario.name,
                username: usuario.username,
                email: usuario.email,
                password_hash: passwordHash,
                profile_picture_url: avatarUrl
            }
        });

        idsUsuarios.set(usuario.email, usuarioCadastrado.id);
    }

    console.log("Usuários e avatares cadastrados!");
}

// LOJAS

async function cadastrarLojas() {
    for (const loja of lojas) {
        const proprietarioId = idsUsuarios.get(loja.proprietario);

        const categoria = await prisma.categories.findFirst({
            where: {
                name: loja.categoria,
                parent_category_id: null
            }
        });

        if (!proprietarioId || !categoria) {
            throw new Error(
                `Proprietário ou categoria não encontrada: ${loja.name}`
            );
        }

        const logoUrl = await copiarImagem(
            "lojas",
            `logos/${loja.slug}.png`
        );

        const bannerUrl = await copiarImagem(
            "lojas",
            `banners/${loja.slug}.webp`
        );

        let lojaCadastrada = await prisma.stores.findFirst({
            where: {
                name: loja.name,
                user_id: proprietarioId
            }
        });

        if (!lojaCadastrada) {
            lojaCadastrada = await prisma.stores.create({
                data: {
                    name: loja.name,
                    description: loja.description,
                    user_id: proprietarioId,
                    category_id: categoria.id,
                    logo_url: logoUrl,
                    banner_url: bannerUrl
                }
            });
        } else {
            lojaCadastrada = await prisma.stores.update({
                where: {
                    id: lojaCadastrada.id
                },
                data: {
                    logo_url: logoUrl,
                    banner_url: bannerUrl
                }
            });
        }

        lojasCadastradas.set(loja.slug, {
            id: lojaCadastrada.id,
            user_id: lojaCadastrada.user_id
        });
    }

    console.log("Lojas cadastradas!");
}

// PRODUTOS E IMAGENS

async function cadastrarProdutos() {
    for (const grupo of produtos) {
        const loja = lojasCadastradas.get(grupo.loja);

        const dadosLoja = lojas.find(
            (item) => item.slug === grupo.loja
        );

        if (!loja || !dadosLoja) {
            throw new Error(
                `Loja não encontrada: ${grupo.loja}`
            );
        }

        const categoriaPai = await prisma.categories.findFirst({
            where: {
                name: dadosLoja.categoria,
                parent_category_id: null
            }
        });

        if (!categoriaPai) {
            throw new Error(
                `Categoria não encontrada: ${dadosLoja.categoria}`
            );
        }

        for (const item of grupo.itens) {
            const categoria = await prisma.categories.findFirst({
                where: {
                    name: item.subcategoria,
                    parent_category_id: categoriaPai.id
                }
            });

            if (!categoria) {
                throw new Error(
                    `Subcategoria não encontrada: ${item.subcategoria}`
                );
            }

            let produto = await prisma.product.findFirst({
                where: {
                    name: item.name,
                    store_id: loja.id
                }
            });

            if (!produto) {
                produto = await prisma.product.create({
                    data: {
                        name: item.name,
                        description: `${item.name} da loja ${dadosLoja.name}.`,
                        price: item.price,
                        stock: item.stock,
                        store_id: loja.id,
                        category_id: categoria.id
                    }
                });
            }

            const nomeImagem =
                imagensCompartilhadas[item.slug] ?? item.slug;

            const imagemUrl = await copiarImagem(
                "produtos",
                `${nomeImagem}.webp`
            );

            const imagemExistente =
                await prisma.productImages.findFirst({
                    where: {
                        product_id: produto.id,
                        image_url: imagemUrl
                    }
                });

            if (!imagemExistente) {
                const ultimaImagem =
                    await prisma.productImages.aggregate({
                        where: {
                            product_id: produto.id
                        },
                        _max: {
                            order: true
                        }
                    });

                await prisma.productImages.create({
                    data: {
                        product_id: produto.id,
                        image_url: imagemUrl,
                        order: (ultimaImagem._max.order ?? -1) + 1
                    }
                });
            }

            produtosCadastrados.push({
                id: produto.id,
                slug: item.slug,
                proprietarioId: loja.user_id
            });
        }
    }

    console.log("Produtos e imagens cadastrados!");
}

// COMENTÁRIOS EM AVALIAÇÕES

async function cadastrarComentario(
    usuarioId: number,
    conteudo: string,
    tipo: "loja" | "produto",
    avaliacaoId: number
) {
    const dados = {
        user_id: usuarioId,
        content: conteudo,
        store_rating_id: tipo === "loja" ? avaliacaoId : null,
        product_rating_id: tipo === "produto" ? avaliacaoId : null
    };

    const existente = await prisma.ratingComments.findFirst({
        where: dados
    });

    if (!existente) {
        await prisma.ratingComments.create({
            data: dados
        });
    }
}

// AVALIAÇÕES DE LOJAS

async function cadastrarAvaliacoesLojas() {
    const avaliacoes = [
        {
            rating: 5,
            comment: "Excelente atendimento e ótimos produtos!"
        },
        {
            rating: 4,
            comment: "Gostei bastante da loja. Recomendo!"
        },
        {
            rating: 3,
            comment: "Boa loja, mas poderia ter mais variedade."
        },
        {
            rating: 1,
            comment: "Não gostei do atendimento."
        },
        {
            rating: 2,
            comment: "Esperava uma experiência melhor."
        },
        {
            rating: 0,
            comment: "Experiência muito ruim. Não recomendo."
        },
        {
            rating: 5,
            comment: "Ótima experiência, voltarei mais vezes!"
        },
        {
            rating: 4,
            comment: "Produtos de qualidade e preços justos."
        }
    ];

    const usuariosIds = [...idsUsuarios.values()];

    let indice = 0;

    for (const loja of lojasCadastradas.values()) {
        const clientes = usuariosIds.filter(
            (id) => id !== loja.user_id
        );

        for (let i = 0; i < 2; i++) {
            const clienteId =
                clientes[(indice + i) % clientes.length];

            const dados =
                avaliacoes[(indice + i) % avaliacoes.length];

            let avaliacao = await prisma.storeRating.findFirst({
                where: {
                    user_id: clienteId,
                    store_id: loja.id
                }
            });

            if (!avaliacao) {
                avaliacao = await prisma.storeRating.create({
                    data: {
                        user_id: clienteId,
                        store_id: loja.id,
                        rating: dados.rating,
                        comment: dados.comment
                    }
                });
            }

            if (i === 0) {
                const resposta = avaliacao.rating >= 4
                    ? "Muito obrigado pela avaliação! Esperamos vê-lo novamente."
                    : "Agradecemos pelo feedback. Vamos trabalhar para melhorar.";

                await cadastrarComentario(
                    loja.user_id,
                    resposta,
                    "loja",
                    avaliacao.id
                );
            }
        }

        indice += 2;
    }

    console.log("Avaliações de lojas cadastradas!");
}

// AVALIAÇÕES DE PRODUTOS

async function cadastrarAvaliacoesProdutos() {
    const avaliacoes = [
        {
            rating: 5,
            comment: "Excelente produto! Superou minhas expectativas."
        },
        {
            rating: 4,
            comment: "Muito bom, recomendo a compra."
        },
        {
            rating: 3,
            comment: "Produto razoável, dentro do esperado."
        },
        {
            rating: 5,
            comment: "Ótima qualidade e bom custo-benefício."
        },
        {
            rating: 2,
            comment: "Esperava uma qualidade melhor."
        },
        {
            rating: 4,
            comment: "Gostei do produto, compraria novamente."
        },
        {
            rating: 1,
            comment: "Infelizmente, não atendeu minhas expectativas."
        },
        {
            rating: 0,
            comment: "Não gostei do produto. Não recomendo."
        },
        {
            rating: 5,
            comment: "Produto muito bom, estou satisfeito!"
        },
        {
            rating: 4,
            comment: "Boa qualidade e preço adequado."
        }
    ];

    const usuariosIds = [...idsUsuarios.values()];

    const produtosComResposta = [
        "arroz",
        "mouse-gamer",
        "ps5"
    ];

    // Alterna entre produtos com 3, 1, 2 e 1 avaliações
    const quantidades = [3, 1, 2, 1];

    for (const [indice, produto] of produtosCadastrados.entries()) {
        const clientes = usuariosIds.filter(
            (id) => id !== produto.proprietarioId
        );

        const quantidade =
            quantidades[indice % quantidades.length];

        for (let i = 0; i < quantidade; i++) {
            const clienteId =
                clientes[(indice + i) % clientes.length];

            const dados =
                avaliacoes[(indice + i) % avaliacoes.length];

            let avaliacao = await prisma.productRatings.findFirst({
                where: {
                    user_id: clienteId,
                    product_id: produto.id
                }
            });

            if (!avaliacao) {
                avaliacao = await prisma.productRatings.create({
                    data: {
                        user_id: clienteId,
                        product_id: produto.id,
                        rating: dados.rating,
                        comment: dados.comment
                    }
                });
            }

            if (
                i === 0 &&
                produtosComResposta.includes(produto.slug)
            ) {
                const resposta = avaliacao.rating >= 4
                    ? "Muito obrigado pela preferência!"
                    : "Agradecemos pelo feedback e lamentamos pela experiência.";

                await cadastrarComentario(
                    produto.proprietarioId,
                    resposta,
                    "produto",
                    avaliacao.id
                );
            }
        }
    }

    console.log("Avaliações de produtos cadastradas!");
}

// EXECUÇÃO DA SEED

async function main() {
    console.log("Iniciando seed da Stock.io...");

    await cadastrarCategorias();
    await cadastrarUsuarios();
    await cadastrarLojas();
    await cadastrarProdutos();
    await cadastrarAvaliacoesLojas();
    await cadastrarAvaliacoesProdutos();

    console.log("Comentários cadastrados!");
    console.log("Seed finalizada com sucesso!");
}

main()
    .catch((erro) => {
        console.error(erro);
        process.exitCode = 1;
    })
    .finally(async () => {
        await prisma.$disconnect();
    });