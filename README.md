# Calculadora de Predição da Temperatura Interna de Fêmeas Suínas Lactantes (Modelo GAMM)

Aplicação web estática para predição da **Temperatura Interna Estimada** de fêmeas suínas lactantes a partir da hora do dia e da temperatura do ar (1 hora antes), baseada em modelo GAMM com spline cíclica horária.

---

### Modelo Matemático

$$
\text{Temp\_Interna} =
\exp\left(
3.63582407228194
+ 0.00190529792843674 \times \text{Temp}
+ f(\text{hora})
\right)
$$

- **Intercepto ($\beta_0$):** `3.63582407228194`
- **Temperatura ($\beta_1$):** `0.00190529792843674`
- **Efeito Horário $f(\text{hora})$:** 24 valores suavizados de 00:00 às 23:00 (spline cíclica circadiana)
