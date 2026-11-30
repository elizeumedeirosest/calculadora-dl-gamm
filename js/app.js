// Orquestrador da aplicação: estado, inputs, medição de intervalo e exportações

document.addEventListener('DOMContentLoaded', () => {
  'use strict';

  const dom = {
    themeToggle: document.getElementById('themeToggle'),
    themeIconSun: document.getElementById('themeIconSun'),
    themeIconMoon: document.getElementById('themeIconMoon'),
    hourSelect: document.getElementById('hourSelect'),
    tempInput: document.getElementById('tempInput'),
    tempRange: document.getElementById('tempRange'),
    presetChips: document.querySelectorAll('.chip-btn'),
    heroPredValue: document.getElementById('heroPredValue'),
    heroPredSubtext: document.getElementById('heroPredSubtext'),
    heroVsAvgBadge: document.getElementById('heroVsAvgBadge'),
    metricEffect: document.getElementById('metricEffect'),
    metricEta: document.getElementById('metricEta'),
    metricTemp: document.getElementById('metricTemp'),
    statAvg: document.getElementById('statAvg'),
    statPeak: document.getElementById('statPeak'),
    statTrough: document.getElementById('statTrough'),
    statAmplitude: document.getElementById('statAmplitude'),
    rangeBanner: document.getElementById('rangeBanner'),
    rangeHours: document.getElementById('rangeHours'),
    rangeDelta: document.getElementById('rangeDelta'),
    rangeAvg: document.getElementById('rangeAvg'),
    rangeMax: document.getElementById('rangeMax'),
    rangeMin: document.getElementById('rangeMin'),
    btnClearRange: document.getElementById('btnClearRange'),
    chartCanvas: document.getElementById('gammChart'),
    chartLegendCaption: document.getElementById('chartLegendCaption'),
    btnCopy: document.getElementById('btnCopy'),
    btnExportCSV: document.getElementById('btnExportCSV'),
    btnExportPNG: document.getElementById('btnExportPNG'),
    toast: document.getElementById('toastHud'),
    toastMessage: document.getElementById('toastMessage')
  };

  const state = {
    hour: 8,
    temp: GAMMModel.TEMP_DEFAULT,
    dailyResults: null,
    currentPred: null,
    activeRangeStats: null
  };

  // Preenche o seletor de horas de 00:00 a 23:00 sem período do dia
  function initHourOptions() {
    dom.hourSelect.innerHTML = '';
    for (let h = 0; h < 24; h++) {
      const opt = document.createElement('option');
      opt.value = h;
      opt.textContent = `${String(h).padStart(2, '0')}:00`;
      if (h === state.hour) opt.selected = true;
      dom.hourSelect.appendChild(opt);
    }
  }

  const chartEngine = new GAMMChart(dom.chartCanvas, {
    onHourSelect: (newHour) => {
      state.hour = newHour;
      dom.hourSelect.value = newHour;
      updateCalculation();
    },
    onRangeSelect: (range) => {
      if (!range || !state.dailyResults) {
        state.activeRangeStats = null;
        if (dom.rangeBanner) dom.rangeBanner.style.display = 'none';
        return;
      }
      const stats = GAMMModel.calculateRangeStats(state.dailyResults.series, range.startHour, range.endHour);
      state.activeRangeStats = stats;
      renderRangeBanner(stats);
    }
  });

  // Exibe o painel de análise de intervalo (estilo Google Finance)
  function renderRangeBanner(stats) {
    if (!dom.rangeBanner || !stats) return;
    const startStr = `${String(stats.startHour).padStart(2, '0')}:00`;
    const endStr = `${String(stats.endHour).padStart(2, '0')}:00`;
    dom.rangeHours.textContent = `${startStr} às ${endStr}`;

    const sign = stats.delta >= 0 ? '+' : '';
    const arrow = stats.delta > 0 ? '▲' : (stats.delta < 0 ? '▼' : '—');
    dom.rangeDelta.textContent = `${sign}${GAMMModel.formatPtBR(stats.delta, 2)} °C (${sign}${stats.deltaPct.toFixed(2)}%) ${arrow}`;
    dom.rangeDelta.style.color = stats.delta > 0 ? 'var(--accent-orange)' : (stats.delta < 0 ? 'var(--accent-emerald)' : 'var(--text-primary)');
    dom.rangeAvg.textContent = `${GAMMModel.formatPtBR(stats.avg, 2)} °C`;
    dom.rangeMax.textContent = `${GAMMModel.formatPtBR(stats.max, 2)} °C`;
    dom.rangeMin.textContent = `${GAMMModel.formatPtBR(stats.min, 2)} °C`;
    dom.rangeBanner.style.display = 'block';
  }

  if (dom.btnClearRange) {
    dom.btnClearRange.addEventListener('click', () => {
      chartEngine.clearRange();
      state.activeRangeStats = null;
      dom.rangeBanner.style.display = 'none';
    });
  }

  // Alterna entre tema claro e escuro com persistência no localStorage
  function initTheme() {
    const saved = localStorage.getItem('gamm_theme');
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    setTheme(saved || (prefersDark ? 'dark' : 'light'));

    dom.themeToggle.addEventListener('click', () => {
      const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      setTheme(next);
      localStorage.setItem('gamm_theme', next);
    });

    if (window.matchMedia) {
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
        if (!localStorage.getItem('gamm_theme')) setTheme(e.matches ? 'dark' : 'light');
      });
    }
  }

  function setTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    dom.themeIconSun.style.display = theme === 'dark' ? 'block' : 'none';
    dom.themeIconMoon.style.display = theme === 'dark' ? 'none' : 'block';
    chartEngine.render();
  }

  let toastTimer = null;
  function showToast(message) {
    if (toastTimer) clearTimeout(toastTimer);
    dom.toastMessage.textContent = message;
    dom.toast.classList.add('show');
    toastTimer = setTimeout(() => dom.toast.classList.remove('show'), 2400);
  }

  function updateCalculation() {
    try {
      const tempVal = Number(state.temp);
      if (!Number.isFinite(tempVal)) {
        dom.heroPredValue.textContent = '—';
        dom.heroPredSubtext.textContent = 'Temperatura inválida.';
        return;
      }

      state.currentPred = GAMMModel.predict(state.hour, tempVal);
      state.dailyResults = GAMMModel.predictDay(tempVal);

      dom.heroPredValue.textContent = `${GAMMModel.formatPtBR(state.currentPred.tempInterna, 2)} °C`;
      dom.heroPredSubtext.textContent = `Previsão pontual às ${String(state.hour).padStart(2, '0')}:00 com temperatura do ar de ${GAMMModel.formatPtBR(tempVal, 2)} °C.`;

      // Badge de alerta térmico: laranja se acima da média (calor), verde se abaixo (conforto)
      const diffPct = ((state.currentPred.tempInterna - state.dailyResults.average) / state.dailyResults.average) * 100;
      const sign = diffPct >= 0 ? '+' : '';
      if (diffPct >= 0) {
        dom.heroVsAvgBadge.textContent = `${sign}${diffPct.toFixed(2)}% vs. média (alerta de calor)`;
        dom.heroVsAvgBadge.style.backgroundColor = 'rgba(255, 149, 0, 0.15)';
        dom.heroVsAvgBadge.style.color = '#ff9500';
      } else {
        dom.heroVsAvgBadge.textContent = `${diffPct.toFixed(2)}% vs. média (conforto)`;
        dom.heroVsAvgBadge.style.backgroundColor = 'rgba(52, 199, 89, 0.15)';
        dom.heroVsAvgBadge.style.color = '#34c759';
      }

      // Métricas técnicas (na aba da sanfona)
      if (dom.metricEffect) dom.metricEffect.textContent = GAMMModel.formatPtBR(state.currentPred.f, 8);
      if (dom.metricEta) dom.metricEta.textContent = GAMMModel.formatPtBR(state.currentPred.eta, 6);
      if (dom.metricTemp) dom.metricTemp.textContent = `${GAMMModel.formatPtBR(tempVal, 2)} °C`;

      // Resumo diário com 2 casas decimais
      dom.statAvg.textContent = `${GAMMModel.formatPtBR(state.dailyResults.average, 2)} °C`;
      dom.statPeak.textContent = `${GAMMModel.formatPtBR(state.dailyResults.max, 2)} °C (${String(state.dailyResults.peakHour).padStart(2, '0')}h)`;
      dom.statTrough.textContent = `${GAMMModel.formatPtBR(state.dailyResults.min, 2)} °C (${String(state.dailyResults.troughHour).padStart(2, '0')}h)`;
      dom.statAmplitude.textContent = `Δ ${GAMMModel.formatPtBR(state.dailyResults.amplitude, 2)} °C (${state.dailyResults.variationPct.toFixed(2)}%)`;

      chartEngine.setData(state.dailyResults, state.hour);

      if (state.activeRangeStats) {
        const updated = GAMMModel.calculateRangeStats(state.dailyResults.series, state.activeRangeStats.startHour, state.activeRangeStats.endHour);
        state.activeRangeStats = updated;
        renderRangeBanner(updated);
      }

    } catch (err) {
      console.error(err);
      dom.heroPredValue.textContent = 'Erro';
      dom.heroPredSubtext.textContent = err.message;
    }
  }

  function handleTempChange(newTemp) {
    const val = Number(newTemp);
    if (!Number.isFinite(val)) return;
    state.temp = val;
    dom.tempInput.value = val.toFixed(2);
    dom.tempRange.value = Math.min(42, Math.max(10, val));
    dom.presetChips.forEach(chip => {
      chip.classList.toggle('active', Math.abs(Number(chip.dataset.temp) - val) < 0.1);
    });
    updateCalculation();
  }

  dom.hourSelect.addEventListener('change', (e) => {
    state.hour = Number(e.target.value);
    chartEngine.setSelectedHour(state.hour);
    updateCalculation();
  });

  dom.tempInput.addEventListener('change', (e) => handleTempChange(e.target.value));
  dom.tempInput.addEventListener('input', (e) => {
    const v = Number(e.target.value);
    if (Number.isFinite(v)) {
      state.temp = v;
      dom.tempRange.value = Math.min(42, Math.max(10, v));
      updateCalculation();
    }
  });

  dom.tempRange.addEventListener('input', (e) => handleTempChange(e.target.value));

  dom.presetChips.forEach(chip => {
    chip.addEventListener('click', () => handleTempChange(Number(chip.dataset.temp)));
  });

  // Copia resumo prático em linguagem clara para granjas e técnicos
  dom.btnCopy.addEventListener('click', async () => {
    if (!state.currentPred || !state.dailyResults) return;

    const hourStr = `${String(state.hour).padStart(2, '0')}:00`;
    const diffPct = ((state.currentPred.tempInterna - state.dailyResults.average) / state.dailyResults.average) * 100;
    const sign = diffPct >= 0 ? '+' : '';
    const status = diffPct >= 0
      ? `Alerta de Calor (${sign}${diffPct.toFixed(2)}% vs. média)`
      : `Conforto Térmico (${diffPct.toFixed(2)}% vs. média)`;

    const lines = [
      `🐷 TEMPERATURA INTERNA ESTIMADA — FÊMEAS SUÍNAS LACTANTES`,
      `Horário: ${hourStr}`,
      `Temperatura do Ar (1h antes): ${GAMMModel.formatPtBR(state.temp, 2)} °C`,
      `Temperatura Interna Estimada: ${GAMMModel.formatPtBR(state.currentPred.tempInterna, 2)} °C`,
      `Condição Térmica: ${status}`,
      ``,
      `📊 RESUMO DO DIA (24h)`,
      `Média: ${GAMMModel.formatPtBR(state.dailyResults.average, 2)} °C`,
      `Máxima: ${GAMMModel.formatPtBR(state.dailyResults.max, 2)} °C às ${String(state.dailyResults.peakHour).padStart(2, '0')}h`,
      `Mínima: ${GAMMModel.formatPtBR(state.dailyResults.min, 2)} °C às ${String(state.dailyResults.troughHour).padStart(2, '0')}h`,
      `Amplitude: ${GAMMModel.formatPtBR(state.dailyResults.amplitude, 2)} °C (${state.dailyResults.variationPct.toFixed(2)}%)`
    ];

    if (state.activeRangeStats) {
      const s = state.activeRangeStats;
      const ds = s.delta >= 0 ? '+' : '';
      lines.push(
        ``,
        `🔍 ANÁLISE DO PERÍODO (${String(s.startHour).padStart(2, '0')}h às ${String(s.endHour).padStart(2, '0')}h)`,
        `Variação: ${ds}${GAMMModel.formatPtBR(s.delta, 2)} °C (${ds}${s.deltaPct.toFixed(2)}%)`,
        `Média no período: ${GAMMModel.formatPtBR(s.avg, 2)} °C`,
        `Mín/Máx: ${GAMMModel.formatPtBR(s.min, 2)} °C / ${GAMMModel.formatPtBR(s.max, 2)} °C`
      );
    }

    const text = lines.join('\n');

    try {
      await navigator.clipboard.writeText(text);
      showToast('✓ Resumo copiado para a área de transferência');
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showToast('✓ Resumo copiado!');
    }
  });

  // Exporta CSV com separador ponto e vírgula e vírgula decimal (padrão Excel Brasil)
  dom.btnExportCSV.addEventListener('click', () => {
    if (!state.dailyResults || !state.dailyResults.series) return;

    const headers = ['Hora', 'Temp_Ar_1h_Antes_C', 'Temp_Interna_Estimada_C', 'Situacao_Termica', 'Efeito_Horario', 'Preditor_Linear'];
    const rows = [headers.join(';')];

    state.dailyResults.series.forEach(item => {
      const isAbove = item.tempInterna >= state.dailyResults.average;
      rows.push([
        `${String(item.hour).padStart(2, '0')}:00`,
        item.temp.toFixed(2).replace('.', ','),
        item.tempInterna.toFixed(2).replace('.', ','),
        isAbove ? 'Acima da Media (Alerta)' : 'Abaixo da Media (Conforto)',
        item.f.toFixed(8).replace('.', ','),
        item.eta.toFixed(6).replace('.', ',')
      ].join(';'));
    });

    const blob = new Blob(['\uFEFF' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `temperatura_suinos_${state.temp.toFixed(1).replace('.', '_')}C.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToast('✓ Planilha exportada (compatível com Excel Brasil)');
  });

  dom.btnExportPNG.addEventListener('click', () => {
    try {
      const link = document.createElement('a');
      link.href = chartEngine.exportPNG();
      link.download = `curva_temperatura_suinos_${state.temp.toFixed(1).replace('.', '_')}C.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast('✓ Imagem da curva salva em PNG');
    } catch (e) {
      console.error(e);
      showToast('Erro ao exportar gráfico.');
    }
  });

  initHourOptions();
  initTheme();
  handleTempChange(GAMMModel.TEMP_DEFAULT);
});
