/**
 * Modelo Estatístico GAMM (Generalized Additive Mixed Model)
 * 
 * Implementação cliente pura dos parâmetros e função de ligação
 * do modelo ajustado para predição de Densidade Larval (DL).
 * 
 * Equação:
 *   DL_predito = exp(β₀ + β₁ * TempAr_Media1 + f(hora))
 */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.GAMMModel = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Parâmetros fixos estimados pelo GAMM
  const BETA0 = 3.63582407228194;
  const BETA1 = 0.00190529792843674;

  // Efeitos suavizados f(hora) para h ∈ [0, 23] (base cíclica GAM)
  const EFEITOS = [
    0.00732015889749386,  // 00:00
    0.00475459183180731,  // 01:00
    0.00164260758352035,  // 02:00
    -0.00214573001934455, // 03:00
    -0.00631717163011154, // 04:00
    -0.00974331254700674, // 05:00
    -0.011774015398676,   // 06:00
    -0.0126788709608405,  // 07:00 (Mínimo efeito)
    -0.0118946267061401,  // 08:00
    -0.0102123514875791,  // 09:00
    -0.00811103111560381, // 10:00
    -0.00527207565556727, // 11:00
    -0.00222149068936912, // 12:00
    0.0000526058754904274,// 13:00
    0.00249874200090931,  // 14:00
    0.00403738536495095,  // 15:00
    0.00442385072662792,  // 16:00
    0.00531747227784334,  // 17:00
    0.00682103449085684,  // 18:00
    0.00872060678284296,  // 19:00
    0.00992936331050935,  // 20:00 (Pico máximo)
    0.00972467069043063,  // 21:00
    0.00866476237401774,  // 22:00
    0.00732015889749386   // 23:00
  ];

  const TEMP_DEFAULT = 25.88506; // Média de referência do estudo

  /**
   * Calcula a predição pontual para uma hora e temperatura específica.
   * @param {number} hour Hora do dia (0 a 23)
   * @param {number} temp Temperatura do ar defasada (°C)
   * @returns {Object} Detalhes do cálculo
   */
  function predict(hour, temp) {
    const h = Math.max(0, Math.min(23, Math.round(Number(hour))));
    const t = Number(temp);

    if (!Number.isFinite(t)) {
      throw new Error('A temperatura deve ser um número válido.');
    }

    const f = EFEITOS[h];
    const eta = BETA0 + BETA1 * t + f;
    const y = Math.exp(eta);

    return {
      hour: h,
      temp: t,
      f: f,
      eta: eta,
      dl: y
    };
  }

  /**
   * Calcula o vetor completo de 24 horas para uma dada temperatura.
   * @param {number} temp Temperatura do ar defasada (°C)
   * @returns {Object} Estatísticas e série temporal de 24h
   */
  function predictDay(temp) {
    const series = [];
    let sum = 0;
    let minVal = Infinity;
    let maxVal = -Infinity;
    let peakHour = 0;
    let troughHour = 0;

    for (let h = 0; h < 24; h++) {
      const pred = predict(h, temp);
      series.push(pred);
      sum += pred.dl;

      if (pred.dl > maxVal) {
        maxVal = pred.dl;
        peakHour = h;
      }
      if (pred.dl < minVal) {
        minVal = pred.dl;
        troughHour = h;
      }
    }

    const avg = sum / 24;
    const amplitude = maxVal - minVal;
    const variationPct = ((maxVal - minVal) / avg) * 100;

    return {
      series,
      average: avg,
      min: minVal,
      max: maxVal,
      amplitude,
      variationPct,
      peakHour,
      troughHour
    };
  }

  /**
   * Formatação de número padrão pt-BR
   */
  function formatPtBR(num, minDecimals = 4, maxDecimals = minDecimals) {
    if (!Number.isFinite(num)) return '—';
    return Number(num).toLocaleString('pt-BR', {
      minimumFractionDigits: minDecimals,
      maximumFractionDigits: maxDecimals
    });
  }

  return {
    BETA0,
    BETA1,
    EFEITOS,
    TEMP_DEFAULT,
    predict,
    predictDay,
    formatPtBR
  };
});
