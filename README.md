# Calculadora de Predição da Temperatura Interna de Fêmeas Suínas Lactantes (Modelo GAMM)

Aplicação web estática para predição da **Temperatura Interna Estimada** de fêmeas suínas lactantes a partir da hora do dia e da temperatura do ar (1 hora antes), baseada no modelo GAMM com spline cíclica horária.

---

### Modelo Matemático

A temperatura interna estimada é calculada pela seguinte expressão:

`Temp_Interna = exp(3.63582407228194 + 0.00190529792843674 × Temp + f(hora))`

Onde:

- **Intercepto (β₀):** `3.63582407228194`
- **Temperatura (β₁):** `0.00190529792843674`
- **Horário (f(hora)):** 24 valores suavizados de 00:00 às 23:00, representando a spline cíclica circadiana.
