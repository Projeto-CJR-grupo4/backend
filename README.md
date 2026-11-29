# Stock.io — Backend

Plataforma para quem quer vender online: cada usuário monta a própria loja, cadastra os produtos e recebe avaliações dos clientes. Projeto do Grupo 4 no Processo Trainee da CJR.

O frontend está em [Projeto-CJR-grupo4/frontend](https://github.com/Projeto-CJR-grupo4/frontend).

## Stack

 NestJS e TypeScript -> API  
 Prisma e SQLite -> Banco  
 JWT e bcrypt -> Autenticação  
 Multer -> Upload de imagens  

## Estado atual

- **Usuários**: cadastro, login com JWT, edição do perfil, foto de perfil, troca de senha e exclusão da conta.
- **Lojas**: criação, edição e exclusão, com upload de logo, banner e foto. Só o dono pode editar ou excluir.
- **Produtos**: cadastro com até 4 fotos. Só o dono da loja pode criar, editar ou excluir.
- **Categorias**: categorias e subcategorias (`parent_category_id`).
- **Avaliações**: avaliações de lojas e de produtos, com comentários.

As rotas de leitura (listar lojas, produtos, categorias e avaliações) são públicas. As outras precisam do header `Authorization: Bearer <token>`.

## Como rodar

Precisa do Node.js.

```bash
npm install
cp .env.example .env
npx prisma generate
npx prisma migrate dev
npm run start:dev
```

A API roda em http://localhost:3001, que é a usada pelo frontend.

No `.env`, troque o `JWT_SECRET` por um valor seu.

## Estrutura

```text
prisma/            schema do banco e migrations
src/
  auth/            login, JWT e rotas públicas (@IsPublic)
  user/            usuários e foto de perfil
  lojas/           lojas e upload das imagens da loja
  produtos/        produtos e upload das fotos
  categorias/      categorias e subcategorias
  store-ratings/   avaliações de lojas
  product-ratings/ avaliações de produtos
  rating-comments/ comentários das avaliações
uploads/           imagens enviadas (fica fora do Git)
```

## Equipe

- [Arthur Miranda](https://github.com/art-miranda)
- [Davi Akio](https://github.com/daviakio)
- [Gabriel Carneiro](https://github.com/gabrielhentschke)
