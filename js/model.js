// Modelo GAMM para predição da temperatura interna de fêmeas suínas lactantes
// Equação: Temp_Interna = exp(β₀ + β₁ * TempAr_Media1 + f(hora))

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.GAMMModel = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Parâmetros fixos do modelo
  const BETA0 = 3.63582407228194;
  const BETA1 = 0.00190529792843674;

  // Efeitos suavizados f(hora) para h de 0 a 23 (spline cíclica circadiana)
  const EFEITOS = [
    0.00732015889749386,  // 00:00
    0.00475459183180731,  // 01:00
    0.00164260758352035,  // 02:00
    -0.00214573001934455, // 03:00
    -0.00631717163011154, // 04:00
    -0.00974331254700674, // 05:00
    -0.011774015398676,   // 06:00
    -0.0126788709608405,  // 07:00
    -0.0118946267061401,  // 08:00
    -0.0102123514875791,  // 09:00
    -0.00811103111560381, // 10:00
    -0.00527207565556727, // 11:00
    -0.00222149068936912, // 12:00
    5.26058754904274e-05, // 13:00
    0.00249874200090931,  // 14:00
    0.00403738536495095,  // 15:00
    0.00442385072662792,  // 16:00
    0.00531747227784334,  // 17:00
    0.00682103449085684,  // 18:00
    0.00872060678284296,  // 19:00
    0.00992936331050935,  // 20:00
    0.00972467069043063,  // 21:00
    0.00866476237401774,  // 22:00
    0.00732015889749386   // 23:00
  ];

  const TEMP_DEFAULT = 25.80;

  // Calcula a predição pontual para uma hora e temperatura específica
  function predict(hour, temp) {
    const h = Math.max(0, Math.min(23, Math.round(Number(hour))));
    const t = Number(temp);

    if (!Number.isFinite(t)) {
      throw new Error('A temperatura deve ser um número válido.');
    }

    const f = EFEITOS[h];
    const eta = BETA0 + BETA1 * t + f;
    const y = Math.exp(eta);

    return { hour: h, temp: t, f, eta, dl: y, tempInterna: y };
  }

  // Calcula a série completa das 24 horas para uma dada temperatura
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
      sum += pred.tempInterna;

      if (pred.tempInterna > maxVal) { maxVal = pred.tempInterna; peakHour = h; }
      if (pred.tempInterna < minVal) { minVal = pred.tempInterna; troughHour = h; }
    }

    const avg = sum / 24;
    const amplitude = maxVal - minVal;
    const variationPct = (amplitude / avg) * 100;

    return { series, average: avg, min: minVal, max: maxVal, amplitude, variationPct, peakHour, troughHour };
  }

  // Calcula estatísticas de um intervalo de horas selecionado (estilo Google Finance)
  function calculateRangeStats(series, startHour, endHour) {
    const minH = Math.min(startHour, endHour);
    const maxH = Math.max(startHour, endHour);
    const sub = series.filter(item => item.hour >= minH && item.hour <= maxH);

    if (!sub.length) return null;

    const first = series[startHour];
    const last = series[endHour];
    const delta = last.tempInterna - first.tempInterna;
    const deltaPct = (delta / first.tempInterna) * 100;

    let sum = 0, minVal = Infinity, maxVal = -Infinity;
    sub.forEach(s => {
      sum += s.tempInterna;
      if (s.tempInterna < minVal) minVal = s.tempInterna;
      if (s.tempInterna > maxVal) maxVal = s.tempInterna;
    });

    return {
      startHour, endHour,
      firstVal: first.tempInterna, lastVal: last.tempInterna,
      delta, deltaPct,
      avg: sum / sub.length,
      min: minVal, max: maxVal,
      count: sub.length
    };
  }

  // Formata número no padrão brasileiro com 2 casas decimais por padrão
  function formatPtBR(num, minDecimals = 2, maxDecimals = minDecimals) {
    if (!Number.isFinite(num)) return '—';
    return Number(num).toLocaleString('pt-BR', {
      minimumFractionDigits: minDecimals,
      maximumFractionDigits: maxDecimals
    });
  }

  return { BETA0, BETA1, EFEITOS, TEMP_DEFAULT, predict, predictDay, calculateRangeStats, formatPtBR };
});
