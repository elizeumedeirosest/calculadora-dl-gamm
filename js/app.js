/**
 * Application Controller — Apple UI / UX Orchestration
 * Gerencia o estado, sincronização de inputs, exportações e reatividade.
 */

document.addEventListener('DOMContentLoaded', () => {
  'use strict';

  // Elementos do DOM
  const dom = {
    themeToggle: document.getElementById('themeToggle'),
    themeIconSun: document.getElementById('themeIconSun'),
    themeIconMoon: document.getElementById('themeIconMoon'),
    
    // Inputs
    hourSelect: document.getElementById('hourSelect'),
    tempInput: document.getElementById('tempInput'),
    tempRange: document.getElementById('tempRange'),
    presetChips: document.querySelectorAll('.chip-btn'),

    // Hero Resultados
    heroPredValue: document.getElementById('heroPredValue'),
    heroPredSubtext: document.getElementById('heroPredSubtext'),
    heroVsAvgBadge: document.getElementById('heroVsAvgBadge'),

    // Métricas detalhadas
    metricEffect: document.getElementById('metricEffect'),
    metricEta: document.getElementById('metricEta'),
    metricTemp: document.getElementById('metricTemp'),

    // Resumo diário
    statAvg: document.getElementById('statAvg'),
    statPeak: document.getElementById('statPeak'),
    statTrough: document.getElementById('statTrough'),
    statAmplitude: document.getElementById('statAmplitude'),

    // Canvas do Gráfico
    chartCanvas: document.getElementById('gammChart'),
    chartLegendCaption: document.getElementById('chartLegendCaption'),

    // Ações
    btnCopy: document.getElementById('btnCopy'),
    btnExportCSV: document.getElementById('btnExportCSV'),
    btnExportPNG: document.getElementById('btnExportPNG'),
    toast: document.getElementById('toastHud'),
    toastMessage: document.getElementById('toastMessage')
  };

  // Estado da aplicação
  const state = {
    hour: 8,
    temp: GAMMModel.TEMP_DEFAULT,
    dailyResults: null,
    currentPred: null
  };

  // Inicializar seletor de horas (00:00 a 23:00)
  function initHourOptions() {
    dom.hourSelect.innerHTML = '';
    for (let h = 0; h < 24; h++) {
      const opt = document.createElement('option');
      opt.value = h;
      const hourPadded = String(h).padStart(2, '0');
      let period = 'Madrugada';
      if (h >= 6 && h < 12) period = 'Manhã';
      else if (h >= 12 && h < 18) period = 'Tarde';
      else if (h >= 18) period = 'Noite';

      opt.textContent = `${hourPadded}:00 (${period})`;
      if (h === state.hour) opt.selected = true;
      dom.hourSelect.appendChild(opt);
    }
  }

  // Inicializar o motor de gráfico de alta definição
  const chartEngine = new GAMMChart(dom.chartCanvas, {
    onHourSelect: (newHour) => {
      state.hour = newHour;
      dom.hourSelect.value = newHour;
      updateCalculation();
    }
  });

  // Alternador de Tema (Light / Dark) com persistência local
  function initTheme() {
    const savedTheme = localStorage.getItem('gamm_theme');
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const initialTheme = savedTheme || (prefersDark ? 'dark' : 'light');

    setTheme(initialTheme);

    dom.themeToggle.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme') || 'light';
      const next = current === 'dark' ? 'light' : 'dark';
      setTheme(next);
      localStorage.setItem('gamm_theme', next);
    });

    if (window.matchMedia) {
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
        if (!localStorage.getItem('gamm_theme')) {
          setTheme(e.matches ? 'dark' : 'light');
        }
      });
    }
  }

  function setTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    if (theme === 'dark') {
      dom.themeIconSun.style.display = 'block';
      dom.themeIconMoon.style.display = 'none';
    } else {
      dom.themeIconSun.style.display = 'none';
      dom.themeIconMoon.style.display = 'block';
    }
    // Re-renderizar gráfico para atualizar cores de eixos e sombras
    chartEngine.render();
  }

  // Exibir Toast estilo Apple HUD
  let toastTimer = null;
  function showToast(message) {
    if (toastTimer) clearTimeout(toastTimer);
    dom.toastMessage.textContent = message;
    dom.toast.classList.add('show');
    toastTimer = setTimeout(() => {
      dom.toast.classList.remove('show');
    }, 2400);
  }

  // Atualizar e calcular previsões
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

      // 1. Atualizar Hero Value
      dom.heroPredValue.textContent = GAMMModel.formatPtBR(state.currentPred.dl, 4);
      dom.heroPredSubtext.textContent = `Previsão pontual às ${String(state.hour).padStart(2, '0')}:00 com temperatura de ${GAMMModel.formatPtBR(tempVal, 2)} °C.`;

      // 2. Badge de comparação com a média diária
      const diffPct = ((state.currentPred.dl - state.dailyResults.average) / state.dailyResults.average) * 100;
      const sign = diffPct > 0 ? '+' : '';
      dom.heroVsAvgBadge.textContent = `${sign}${diffPct.toFixed(2)}% vs. média diária`;
      if (diffPct > 0) {
        dom.heroVsAvgBadge.style.backgroundColor = 'var(--accent-emerald-subtle)';
        dom.heroVsAvgBadge.style.color = 'var(--accent-emerald)';
      } else {
        dom.heroVsAvgBadge.style.backgroundColor = 'var(--accent-blue-subtle)';
        dom.heroVsAvgBadge.style.color = 'var(--accent-blue)';
      }

      // 3. Mini grid de métricas
      dom.metricEffect.textContent = GAMMModel.formatPtBR(state.currentPred.f, 8);
      dom.metricEta.textContent = GAMMModel.formatPtBR(state.currentPred.eta, 6);
      dom.metricTemp.textContent = `${GAMMModel.formatPtBR(tempVal, 2)} °C`;

      // 4. Barra de resumo estatístico de 24 horas
      dom.statAvg.textContent = GAMMModel.formatPtBR(state.dailyResults.average, 4);
      dom.statPeak.textContent = `${GAMMModel.formatPtBR(state.dailyResults.max, 4)} (${String(state.dailyResults.peakHour).padStart(2, '0')}h)`;
      dom.statTrough.textContent = `${GAMMModel.formatPtBR(state.dailyResults.min, 4)} (${String(state.dailyResults.troughHour).padStart(2, '0')}h)`;
      dom.statAmplitude.textContent = `Δ ${GAMMModel.formatPtBR(state.dailyResults.amplitude, 4)} (${state.dailyResults.variationPct.toFixed(2)}%)`;

      // 5. Atualizar Gráfico
      chartEngine.setData(state.dailyResults, state.hour);
      dom.chartLegendCaption.textContent = `Perfil horário em ${GAMMModel.formatPtBR(tempVal, 2)} °C. Clique em qualquer hora para selecioná-la.`;

    } catch (err) {
      console.error(err);
      dom.heroPredValue.textContent = 'Erro';
      dom.heroPredSubtext.textContent = err.message;
    }
  }

  // Sincronização de Inputs de Temperatura
  function handleTempChange(newTemp) {
    const val = Number(newTemp);
    if (!Number.isFinite(val)) return;

    state.temp = val;
    dom.tempInput.value = val;
    dom.tempRange.value = Math.min(45, Math.max(10, val));

    // Atualizar estado visual dos botões de preset
    dom.presetChips.forEach(chip => {
      const chipVal = Number(chip.dataset.temp);
      if (Math.abs(chipVal - val) < 0.05) {
        chip.classList.add('active');
      } else {
        chip.classList.remove('active');
      }
    });

    updateCalculation();
  }

  // Listeners de eventos para inputs
  dom.hourSelect.addEventListener('change', (e) => {
    state.hour = Number(e.target.value);
    chartEngine.setSelectedHour(state.hour);
    updateCalculation();
  });

  dom.tempInput.addEventListener('input', (e) => {
    handleTempChange(e.target.value);
  });

  dom.tempRange.addEventListener('input', (e) => {
    handleTempChange(e.target.value);
  });

  // Chips de cenários rápidos
  dom.presetChips.forEach(chip => {
    chip.addEventListener('click', () => {
      const t = Number(chip.dataset.temp);
      handleTempChange(t);
    });
  });

  // Ação: Copiar Resumo para a Área de Transferência
  dom.btnCopy.addEventListener('click', async () => {
    if (!state.currentPred || !state.dailyResults) return;

    const hourStr = `${String(state.hour).padStart(2, '0')}:00`;
    const textToCopy = [
      `📊 PREVISÃO MODELO GAMM (Densidade Larval - DL)`,
      `--------------------------------------------------`,
      `• Hora de Referência: ${hourStr}`,
      `• Temperatura Defasada (TempAr_Media1): ${GAMMModel.formatPtBR(state.temp, 2)} °C`,
      `• DL Predito: ${GAMMModel.formatPtBR(state.currentPred.dl, 4)}`,
      `• Preditor Linear (η): ${GAMMModel.formatPtBR(state.currentPred.eta, 6)}`,
      `• Efeito Horário f(h): ${GAMMModel.formatPtBR(state.currentPred.f, 8)}`,
      ``,
      `📈 PERFIL DO DIA (24h)`,
      `• Média Diária: ${GAMMModel.formatPtBR(state.dailyResults.average, 4)}`,
      `• Pico: ${GAMMModel.formatPtBR(state.dailyResults.max, 4)} às ${String(state.dailyResults.peakHour).padStart(2, '0')}h`,
      `• Mínima: ${GAMMModel.formatPtBR(state.dailyResults.min, 4)} às ${String(state.dailyResults.troughHour).padStart(2, '0')}h`,
      `• Amplitude: ${GAMMModel.formatPtBR(state.dailyResults.amplitude, 4)} (${state.dailyResults.variationPct.toFixed(2)}%)`,
      `--------------------------------------------------`,
      `Gerado via Calculadora GAMM Web`
    ].join('\n');

    try {
      await navigator.clipboard.writeText(textToCopy);
      showToast('✓ Resumo copiado para a área de transferência');
    } catch {
      // Fallback
      const ta = document.createElement('textarea');
      ta.value = textToCopy;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showToast('✓ Resumo copiado!');
    }
  });

  // Ação: Exportar CSV completo com a curva de 24 horas
  dom.btnExportCSV.addEventListener('click', () => {
    if (!state.dailyResults || !state.dailyResults.series) return;

    const rows = [
      ['Hora', 'Temperatura_C', 'Efeito_Horario_f_h', 'Preditor_Linear_eta', 'DL_Predito']
    ];

    state.dailyResults.series.forEach(item => {
      rows.push([
        `${String(item.hour).padStart(2, '0')}:00`,
        item.temp.toFixed(4),
        item.f.toFixed(10),
        item.eta.toFixed(8),
        item.dl.toFixed(6)
      ]);
    });

    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + rows.map(e => e.join(';')).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `predicao_gamm_dl_temp_${state.temp.toFixed(1)}C.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    showToast('✓ Tabela CSV exportada com sucesso');
  });

  // Ação: Exportar PNG do gráfico
  dom.btnExportPNG.addEventListener('click', () => {
    try {
      const dataUrl = chartEngine.exportPNG();
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `curva_gamm_dl_${state.temp.toFixed(1)}C.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast('✓ Imagem do gráfico salva em PNG');
    } catch (e) {
      console.error(e);
      showToast('Erro ao exportar gráfico.');
    }
  });

  // Inicialização Geral
  initHourOptions();
  initTheme();
  handleTempChange(GAMMModel.TEMP_DEFAULT);
});
