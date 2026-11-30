# Ramal Fácil

Lista telefônica interna do hospital: consulta rápida de ramais por setor para todos os colaboradores e área de gerenciamento para a TI.

> Sistema em produção no Hospital Beneficente Portuguesa do Pará (HBP). Código publicado como portfólio, com autorização da instituição. Credenciais, domínio e endereços internos foram removidos; os valores de configuração são exemplos.

## O problema

A lista de ramais era um PDF impresso e desatualizado, colado nos postos. Achar o ramal de um setor tomava tempo, e cada mudança dependia de refazer e redistribuir o arquivo.

## O que o sistema faz

- **Consulta pública** de ramais com busca instantânea por nome do setor ou número.
- **Gerenciamento** (login obrigatório): cadastro, edição e exclusão, com busca, filtro por setor, ordenação e paginação.
- Interface leve, pensada para abrir rápido em qualquer estação e no celular.

## Perfis de acesso

A consulta é aberta na rede interna. O gerenciamento exige login com o usuário de rede (Active Directory via LDAP), com um usuário local de contingência para quando o AD está indisponível.

## Arquitetura

```mermaid
flowchart LR
    U[Colaborador] --> A[TanStack Start<br/>SSR]
    A --> S[Servidor Node<br/>API e autenticação]
    S --> P[(PostgreSQL<br/>ramais e setores)]
    S -- LDAP --> AD[Active Directory]
```

## Stack

| Camada | Tecnologia |
| --- | --- |
| Aplicação | TanStack Start (React, SSR), TypeScript, Tailwind CSS |
| Servidor | Node.js, `pg`, `ldapjs`, JWT, bcrypt |
| Banco | PostgreSQL |
| Infra | Docker Compose, CI/CD no GitLab |

## Decisões técnicas

- **Mesmo login da rede.** A autenticação saiu de uma senha fixa compartilhada para o Active Directory, no mesmo padrão dos outros sistemas da TI.
- **Consulta sem atrito.** A busca não exige login, porque é a função que todo colaborador usa; só a edição é protegida.

## Como rodar

Pré-requisitos: Docker e Docker Compose.

```bash
cp .env.example .env      # senha do banco, JWT_SECRET e configuração do AD
docker compose up -d --build
```

O schema é criado por `db/001_init.sql` na primeira subida do banco.

## Estrutura

```
src/routes/       consulta pública, login e gerenciamento
server/           autenticação (AD e local)
server.mjs        servidor da aplicação e API
db/               schema do banco
```

## Autor

**Ernesto Brito Costa** — Desenvolvedor Full Stack no HBP
[LinkedIn](https://www.linkedin.com/in/ernestobritocosta) · [Portfólio](https://ernestocosta.com)
