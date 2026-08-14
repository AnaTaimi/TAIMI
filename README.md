# Taimi — CRM de Viagens

Painel CRM para gestão de leads da Taimi Viagens: fila de atendimento, dashboard, importação, resgate de leads frios e integração com WhatsApp/Ana.

Construído com [Lovable](https://lovable.dev), TanStack Start, React, TypeScript, Tailwind CSS e Supabase.

## Pré-requisitos

- [Node.js](https://nodejs.org/) (ou [Bun](https://bun.sh/))
- Conta e projeto no [Supabase](https://supabase.com/)

## Configuração

```sh
cp .env.example .env
```

Preencha as variáveis no `.env` com os dados do seu projeto Supabase:

```env
SUPABASE_PROJECT_ID=
SUPABASE_PUBLISHABLE_KEY=
SUPABASE_URL=
VITE_SUPABASE_PROJECT_ID=
VITE_SUPABASE_PUBLISHABLE_KEY=
VITE_SUPABASE_URL=
```

## Desenvolvimento

```sh
npm i
npm run dev
```

Com Bun:

```sh
bun install
bun run dev
```

## Scripts

| Comando | Descrição |
|---------|-----------|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Build de produção |
| `npm run preview` | Preview do build |
| `npm run lint` | ESLint |
| `npm run format` | Prettier |

## Funcionalidades

- **Dashboard** — métricas, SLA e visão de temperatura dos leads
- **Fila** — atendimento em tempo real
- **Leads** — listagem e detalhe por lead/telefone
- **Importar** — carga de base (ex.: planilhas)
- **Resgate** — reativação de leads frios
- **Auth** — login via Supabase

## Stack

- TanStack Start / Router / Query
- React 19 + TypeScript
- Tailwind CSS + shadcn/ui
- Supabase
