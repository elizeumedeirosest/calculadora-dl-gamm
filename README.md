# Calculadora de Predição de DL — Modelo GAMM

Aplicação web estática de alta fidelidade desenvolvida para predição da média de **Densidade Larval (DL)** a partir da hora do dia e da temperatura do ar defasada (`TempAr_Media1`), baseada em um modelo **GAMM** (*Generalized Additive Mixed Model*) com efeito cíclico circadiano e estrutura autorregressiva AR(1).

Projetada com princípios de **Design Apple (Human Interface Guidelines)**: interface minimalista, responsiva, com suporte nativo a temas Claro e Escuro, feedback háptico visual, gráficos Retina interativos e exportação direta de relatórios.

---

## 🚀 Como Executar Localmente

Como a aplicação é 100% *client-side* (executada diretamente pelo motor JavaScript do navegador), você não precisa instalar Node.js, Python, R ou servidores locais:

1. Dê um duplo clique no arquivo `index.html` ou abra-o em qualquer navegador moderno (Chrome, Safari, Edge, Firefox).
2. Se preferir um servidor de desenvolvimento local, você pode usar:
   - Extensão **Live Server** no VS Code, ou
   - `npx serve .` / `python -m http.server 8000`

---

## 🌐 Como Fazer o Deploy (Disponibilizar no Google / Internet)

Você tem várias opções de hospedagem **totalmente gratuitas**, seguras e com certificado SSL (HTTPS) automático:

### Opção 1: Vercel (Recomendado — Mais Rápido e Moderno)
1. Crie uma conta gratuita em [vercel.com](https://vercel.com).
2. Clique em **Add New** → **Project**.
3. Conecte o repositório do GitHub (ou use a CLI `vercel` na pasta do projeto).
4. Clique em **Deploy**.
5. O link público instantâneo estará pronto (ex: `calculadora-dl-gamm.vercel.app`), com renovação automática a cada atualização.
   *Nota*: A Vercel possui plano Hobby 100% gratuito sem cobrança para projetos pessoais.

### Opção 2: GitHub Pages (100% Gratuito no GitHub)
1. Crie um repositório no seu GitHub (público ou privado) e faça o push desta pasta:
   ```bash
   git remote add origin https://github.com/SEU_USUARIO/calculadora-dl-gamm.git
   git branch -M main
   git push -u origin main
   ```
2. No GitHub, acesse **Settings** → **Pages**.
3. Em **Source**, selecione `Deploy from a branch`, escolha a branch `main` e a pasta `/ (root)`.
4. Clique em **Save**. Em 1 minuto seu link estará disponível em `https://SEU_USUARIO.github.io/calculadora-dl-gamm/`.

### Opção 3: Cloudflare Pages (Direct Upload em 30 segundos)
1. Acesse [dash.cloudflare.com](https://dash.cloudflare.com/) e crie uma conta gratuita.
2. Vá em **Workers & Pages** → **Create application** → **Pages** → **Upload assets**.
3. Arraste a pasta deste projeto e clique em **Deploy Site**.
4. O Cloudflare gera um link `*.pages.dev` de altíssima velocidade global.

---

## 📊 Estrutura do Modelo Matemático

$$\hat{\text{DL}} = \exp\left(\hat{\beta}_0 + \hat{\beta}_1 \times \text{TempAr\_Media1} + \hat{f}(\text{hora})\right)$$

### Coeficientes Calibrados:
- **Intercepto ($\hat{\beta}_0$)**: `3.63582407228194`
- **Coeficiente Térmico ($\hat{\beta}_1$)**: `0.00190529792843674`
- **Efeito Horário $\hat{f}(\text{hora})$**: Matriz suavizada de 24 horas extraída diretamente do ajuste original com spline cíclica, garantindo continuidade suave entre 23:00 e 00:00.

> **Importante:** A estrutura AR(1) foi utilizada durante o ajuste estatístico para descontar a autocorrelação residual das observações sequenciais. Na predição para novos cenários e usuários externos, o valor predito é a **média condicional esperada**, dispensando a exigência de séries históricas de resíduos.

---

## 📁 Arquitetura do Repositório

```text
calculadora-dl-gamm/
├── index.html          # Ponto de entrada semântico (HTML5 + ARIA)
├── vercel.json         # Configuração de rotas limpas para Vercel
├── .gitignore          # Filtros de arquivos de sistema e cache
├── README.md           # Documentação completa
├── assets/
│   └── favicon.svg     # Ícone vetorial estilizado
├── css/
│   ├── tokens.css      # Design tokens Apple (cores, sombras, tipografia, dark mode)
│   └── style.css       # Estilização completa, layouts responsivos e animações
└── js/
    ├── model.js        # Lógica estatística pura, coeficientes e cálculo GAMM
    ├── chart.js        # Engine do gráfico Retina com spline suave e scrubbing interativo
    └── app.js          # Orquestrador de eventos, UI, exportação CSV/PNG e cópia
```

---

## 💡 Recursos de UX / Apple Design
- **Dark Mode Automático**: Detecta preferência do sistema operacional e permite alternância manual instantânea.
- **Gráfico Interativo Scrubbable**: Toque ou passe o cursor sobre qualquer ponto das 24 horas para visualizar o valor instantâneo e selecionar o horário.
- **Entrada Dual de Temperatura**: Ajuste milimétrico por campo numérico ou controle contínuo deslizante, além de presets de temperatura frequentes (Frio, Ameno, Médio, Quente, Extremo).
- **Exportação Multiformato**:
  - Exportação da curva diária em arquivo **CSV** tabulado.
  - Exportação de imagem gráfica em alta resolução **PNG**.
  - Cópia resumida com 1 clique para colar no WhatsApp, e-mail ou artigo científico.
  - Estilos de impressão otimizados para salvar como **PDF** limpo (Ctrl+P / Cmd+P).
