# Calculadora de Predição de DL (Modelo GAMM)

Aplicação web estática para predição da média de **Densidade Larval (DL)** a partir da hora do dia e da temperatura do ar defasada (`TempAr_Media1`), baseada em modelo GAMM com spline cíclica horária.

## 📐 Modelo Matemático

$$\hat{\text{DL}} = \exp\left(3.63582407228194 + 0.00190529792843674 \times \text{Temp} + f(\text{hora})\right)$$

- **Intercepto ($\beta_0$):** `3.63582407228194`
- **Temperatura ($\beta_1$):** `0.00190529792843674`
- **Efeito Horário $f(\text{hora})$:** 24 valores suavizados de 00:00 às 23:00 (spline cíclica circadiana)

## 🚀 Como Usar Localmente

Abra o arquivo `index.html` em qualquer navegador. Não requer instalação nem servidor local.

## 🌐 Publicar no GitHub Pages

1. No repositório do GitHub, vá em **Settings** → **Pages**.
2. Em **Branch**, selecione `main` e a pasta `/ (root)`.
3. Clique em **Save**. O link público estará pronto em instantes.
