// Motor de gráfico canvas interativo
// Renderiza curva contínua, seleção por arrasto com barras tracejadas e pill flutuante

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.GAMMChart = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  class ChartEngine {
    constructor(canvasElement, options = {}) {
      this.canvas = canvasElement;
      this.ctx = canvasElement.getContext('2d');
      this.options = Object.assign({
        onHourSelect: null,
        onRangeSelect: null,
        padding: { top: 32, right: 64, bottom: 42, left: 52 },
        fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", sans-serif'
      }, options);

      this.data = [];
      this.selectedHour = 8;
      this.hoveredHour = null;
      this.isInteracting = false;
      this.isDragging = false;
      this.dragStartHour = null;
      this.dragCurrentHour = null;
      this.activeRange = null;

      this.initEvents();
      this.handleResize();
    }

    getHourFromClientX(clientX) {
      const rect = this.canvas.getBoundingClientRect();
      const pad = this.options.padding;
      const availableWidth = rect.width - pad.left - pad.right;
      if (availableWidth <= 0) return 0;
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left - pad.left) / availableWidth));
      return Math.round(ratio * 23);
    }

    initEvents() {
      this.canvas.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        this.isDragging = true;
        this.dragStartHour = this.getHourFromClientX(e.clientX);
        this.dragCurrentHour = this.dragStartHour;
      });

      window.addEventListener('mousemove', (e) => {
        if (!this.canvas) return;
        const rect = this.canvas.getBoundingClientRect();
        const isInside = e.clientX >= rect.left && e.clientX <= rect.right &&
                         e.clientY >= rect.top && e.clientY <= rect.bottom;

        if (this.isDragging) {
          const h = this.getHourFromClientX(e.clientX);
          if (this.dragCurrentHour !== h) {
            this.dragCurrentHour = h;
            this.render();
          }
        } else if (isInside) {
          this.isInteracting = true;
          const h = this.getHourFromClientX(e.clientX);
          if (this.hoveredHour !== h) {
            this.hoveredHour = h;
            this.render();
          }
        } else if (this.isInteracting) {
          this.isInteracting = false;
          this.hoveredHour = null;
          this.render();
        }
      });

      window.addEventListener('mouseup', (e) => {
        if (!this.isDragging) return;
        this.isDragging = false;
        const endH = this.getHourFromClientX(e.clientX);

        if (this.dragStartHour !== null && endH !== this.dragStartHour) {
          this.activeRange = {
            startHour: Math.min(this.dragStartHour, endH),
            endHour: Math.max(this.dragStartHour, endH)
          };
          if (typeof this.options.onRangeSelect === 'function') {
            this.options.onRangeSelect(this.activeRange);
          }
        } else {
          this.activeRange = null;
          this.selectedHour = this.dragStartHour !== null ? this.dragStartHour : endH;
          if (typeof this.options.onHourSelect === 'function') {
            this.options.onHourSelect(this.selectedHour);
          }
          if (typeof this.options.onRangeSelect === 'function') {
            this.options.onRangeSelect(null);
          }
        }

        this.dragStartHour = null;
        this.dragCurrentHour = null;
        this.render();
      });

      // Suporte touch para telas móveis
      let touchStartX = 0;
      let hasTouchMoved = false;

      this.canvas.addEventListener('touchstart', (e) => {
        if (e.touches.length === 1) {
          touchStartX = e.touches[0].clientX;
          hasTouchMoved = false;
          this.isDragging = true;
          this.dragStartHour = this.getHourFromClientX(touchStartX);
          this.dragCurrentHour = this.dragStartHour;
        }
      }, { passive: true });

      this.canvas.addEventListener('touchmove', (e) => {
        if (e.touches.length === 1 && this.isDragging) {
          const x = e.touches[0].clientX;
          if (Math.abs(x - touchStartX) > 8) hasTouchMoved = true;
          const h = this.getHourFromClientX(x);
          if (this.dragCurrentHour !== h) {
            this.dragCurrentHour = h;
            this.render();
          }
        }
      }, { passive: true });

      this.canvas.addEventListener('touchend', () => {
        this.isDragging = false;

        if (hasTouchMoved && this.dragStartHour !== null && this.dragCurrentHour !== null && this.dragStartHour !== this.dragCurrentHour) {
          this.activeRange = {
            startHour: Math.min(this.dragStartHour, this.dragCurrentHour),
            endHour: Math.max(this.dragStartHour, this.dragCurrentHour)
          };
          if (typeof this.options.onRangeSelect === 'function') {
            this.options.onRangeSelect(this.activeRange);
          }
        } else if (this.dragStartHour !== null) {
          this.activeRange = null;
          this.selectedHour = this.dragStartHour;
          if (typeof this.options.onHourSelect === 'function') {
            this.options.onHourSelect(this.selectedHour);
          }
          if (typeof this.options.onRangeSelect === 'function') {
            this.options.onRangeSelect(null);
          }
        }

        this.dragStartHour = null;
        this.dragCurrentHour = null;
        this.render();
      });

      if (typeof ResizeObserver !== 'undefined') {
        this.resizeObserver = new ResizeObserver(() => this.handleResize());
        this.resizeObserver.observe(this.canvas.parentElement || this.canvas);
      } else {
        window.addEventListener('resize', () => this.handleResize());
      }
    }

    handleResize() {
      const rect = this.canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      this.width = rect.width || 800;
      this.height = rect.height || 280;
      this.canvas.width = Math.floor(this.width * dpr);
      this.canvas.height = Math.floor(this.height * dpr);
      this.ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.ctx.scale(dpr, dpr);
      this.render();
    }

    setData(dayResults, selectedHour = 8) {
      this.data = dayResults.series || [];
      this.selectedHour = selectedHour;
      this.summary = dayResults;
      this.render();
    }

    setSelectedHour(hour) {
      this.selectedHour = hour;
      this.activeRange = null;
      this.render();
    }

    clearRange() {
      this.activeRange = null;
      this.dragStartHour = null;
      this.dragCurrentHour = null;
      this.render();
    }

    getThemeColors() {
      const isDark = document.documentElement.getAttribute('data-theme') === 'dark' ||
        (!document.documentElement.getAttribute('data-theme') && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);

      return {
        isDark,
        accent: isDark ? '#2997ff' : '#0071e3',
        dimLine: isDark ? 'rgba(255, 255, 255, 0.25)' : 'rgba(0, 0, 0, 0.22)',
        dimFill: isDark ? 'rgba(255, 255, 255, 0.04)' : 'rgba(0, 0, 0, 0.03)',
        axisLine: isDark ? 'rgba(255, 255, 255, 0.22)' : 'rgba(0, 0, 0, 0.16)',
        meanLine: isDark ? 'rgba(255, 255, 255, 0.50)' : 'rgba(0, 0, 0, 0.40)',
        rangeBorder: isDark ? 'rgba(41, 151, 255, 0.70)' : 'rgba(0, 113, 227, 0.60)',
        rangeFill: isDark ? 'rgba(41, 151, 255, 0.18)' : 'rgba(0, 113, 227, 0.12)',
        text: isDark ? '#86868b' : '#6e6e73',
        textStrong: isDark ? '#f5f5f7' : '#1d1d1f',
        cardBg: isDark ? 'rgba(28, 28, 30, 0.96)' : 'rgba(255, 255, 255, 0.96)',
        cardBorder: isDark ? 'rgba(255, 255, 255, 0.15)' : 'rgba(0, 0, 0, 0.1)',
        activeRing: isDark ? '#000000' : '#ffffff',
        alertHeat: '#ff9500',
        comfortCool: '#34c759'
      };
    }

    render() {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;
      if (!w || !h || !this.data.length) return;

      const colors = this.getThemeColors();
      const pad = this.options.padding;
      const chartW = w - pad.left - pad.right;
      const chartH = h - pad.top - pad.bottom;
      const yAxis = pad.top + chartH;

      ctx.clearRect(0, 0, w, h);

      const values = this.data.map(d => d.tempInterna || d.dl);
      const rawMin = Math.min(...values);
      const rawMax = Math.max(...values);
      const span = (rawMax - rawMin) || 1;
      const yMin = rawMin - span * 0.15;
      const yMax = rawMax + span * 0.15;

      const getX = (hour) => pad.left + (hour / 23) * chartW;
      const getY = (val) => pad.top + ((yMax - val) / (yMax - yMin)) * chartH;

      // 1. Labels do eixo Y com 2 casas
      const gridSteps = 3;
      ctx.fillStyle = colors.text;
      ctx.font = `500 11px ${this.options.fontFamily}`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';

      for (let i = 0; i <= gridSteps; i++) {
        const val = yMax - ((yMax - yMin) / gridSteps) * i;
        const y = pad.top + (chartH / gridSteps) * i;
        ctx.fillText(val.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '°', pad.left - 8, y);
      }

      // 2. Linha do Eixo X preta (no claro) ou branca (no escuro)
      ctx.beginPath();
      ctx.moveTo(pad.left, yAxis);
      ctx.lineTo(pad.left + chartW, yAxis);
      ctx.strokeStyle = colors.axisLine;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // 3. Linha da Média com destaque e contraste reforçado
      if (this.summary && this.summary.average) {
        const yAvg = getY(this.summary.average);
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = colors.meanLine;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(pad.left, yAvg);
        ctx.lineTo(pad.left + chartW, yAvg);
        ctx.stroke();
        ctx.restore();
      }

      // Pontos das 24 horas
      const points = this.data.map((d, i) => ({
        x: getX(i),
        y: getY(d.tempInterna || d.dl),
        val: d.tempInterna || d.dl,
        hour: i
      }));

      // 4. Identificar se há um intervalo selecionado
      let currentRange = null;
      if (this.isDragging && this.dragStartHour !== null && this.dragCurrentHour !== null) {
        currentRange = {
          startHour: Math.min(this.dragStartHour, this.dragCurrentHour),
          endHour: Math.max(this.dragStartHour, this.dragCurrentHour)
        };
      } else if (this.activeRange) {
        currentRange = this.activeRange;
      }

      const hasRange = currentRange && currentRange.startHour !== currentRange.endHour;

      // 5. Renderização da curva e seleção de intervalo
      if (hasRange) {
        const startIdx = currentRange.startHour;
        const endIdx = currentRange.endHour;
        const selectedPoints = points.slice(startIdx, endIdx + 1);
        const xStart = points[startIdx].x;
        const xEnd = points[endIdx].x;

        // Fundo suave na área total
        ctx.beginPath();
        ctx.moveTo(points[0].x, yAxis);
        ctx.lineTo(points[0].x, points[0].y);
        this.drawSpline(ctx, points);
        ctx.lineTo(points[points.length - 1].x, yAxis);
        ctx.closePath();
        ctx.fillStyle = colors.dimFill;
        ctx.fill();

        // Linha completa em tom cinza suave
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        this.drawSpline(ctx, points);
        ctx.strokeStyle = colors.dimLine;
        ctx.lineWidth = 2;
        ctx.stroke();

        // Sombra de preenchimento na área selecionada
        ctx.fillStyle = colors.rangeFill;
        ctx.fillRect(xStart, pad.top, xEnd - xStart, chartH);

        // Preenchimento gradiente azul sob o trecho selecionado
        const fillGrad = ctx.createLinearGradient(0, pad.top, 0, yAxis);
        fillGrad.addColorStop(0, colors.isDark ? 'rgba(41, 151, 255, 0.35)' : 'rgba(0, 113, 227, 0.25)');
        fillGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

        ctx.beginPath();
        ctx.moveTo(selectedPoints[0].x, yAxis);
        ctx.lineTo(selectedPoints[0].x, selectedPoints[0].y);
        this.drawSpline(ctx, selectedPoints);
        ctx.lineTo(selectedPoints[selectedPoints.length - 1].x, yAxis);
        ctx.closePath();
        ctx.fillStyle = fillGrad;
        ctx.fill();

        // Trecho selecionado da curva em azul vivo
        ctx.beginPath();
        ctx.moveTo(selectedPoints[0].x, selectedPoints[0].y);
        this.drawSpline(ctx, selectedPoints);
        ctx.strokeStyle = colors.accent;
        ctx.lineWidth = 3;
        ctx.stroke();

        // Barras verticais tracejadas de início e fim da seleção
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = colors.rangeBorder;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(xStart, pad.top);
        ctx.lineTo(xStart, yAxis);
        ctx.moveTo(xEnd, pad.top);
        ctx.lineTo(xEnd, yAxis);
        ctx.stroke();
        ctx.restore();

        // Nós nas extremidades selecionadas
        [selectedPoints[0], selectedPoints[selectedPoints.length - 1]].forEach(p => {
          ctx.beginPath();
          ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
          ctx.fillStyle = colors.accent;
          ctx.fill();
          ctx.beginPath();
          ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
          ctx.fillStyle = colors.activeRing;
          ctx.fill();
        });

        // Pill flutuante no topo do gráfico com horário e variação (resgatado)
        const pStart = points[startIdx];
        const pEnd = points[endIdx];
        const delta = pEnd.val - pStart.val;
        const deltaPct = (delta / pStart.val) * 100;
        this.drawRangePill(currentRange, delta, deltaPct, xStart, xEnd, pad, colors);

      } else {
        // Modo Normal (24h)
        const fillGradient = ctx.createLinearGradient(0, pad.top, 0, yAxis);
        fillGradient.addColorStop(0, colors.isDark ? 'rgba(41, 151, 255, 0.22)' : 'rgba(0, 113, 227, 0.16)');
        fillGradient.addColorStop(1, 'rgba(0, 0, 0, 0)');

        ctx.beginPath();
        ctx.moveTo(points[0].x, yAxis);
        ctx.lineTo(points[0].x, points[0].y);
        this.drawSpline(ctx, points);
        ctx.lineTo(points[points.length - 1].x, yAxis);
        ctx.closePath();
        ctx.fillStyle = fillGradient;
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        this.drawSpline(ctx, points);
        ctx.strokeStyle = colors.accent;
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Ponto selecionado único com linha guia pontilhada e tooltip
        const targetHour = (this.hoveredHour !== null && !this.isDragging) ? this.hoveredHour : this.selectedHour;
        if (targetHour >= 0 && targetHour < points.length) {
          const ap = points[targetHour];

          ctx.save();
          ctx.setLineDash([3, 3]);
          ctx.strokeStyle = colors.accent;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(ap.x, pad.top);
          ctx.lineTo(ap.x, yAxis);
          ctx.stroke();
          ctx.restore();

          ctx.beginPath();
          ctx.arc(ap.x, ap.y, 6.5, 0, Math.PI * 2);
          ctx.fillStyle = colors.accent;
          ctx.shadowColor = colors.accent;
          ctx.shadowBlur = 8;
          ctx.fill();
          ctx.shadowBlur = 0;

          ctx.beginPath();
          ctx.arc(ap.x, ap.y, 3, 0, Math.PI * 2);
          ctx.fillStyle = colors.activeRing;
          ctx.fill();

          this.drawCleanTooltip(ap, colors, pad, w);
        }
      }

      // 6. Legenda abreviada posicionada no final da curva
      const lastPoint = points[points.length - 1];
      ctx.fillStyle = colors.accent;
      ctx.font = `600 10.5px ${this.options.fontFamily}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText('Temp.', lastPoint.x + 8, lastPoint.y - 1);
      ctx.textBaseline = 'top';
      ctx.fillText('Int. (°C)', lastPoint.x + 8, lastPoint.y + 1);

      // 7. Labels do eixo X com deslocamento suave para a direita (afastando o 00h da margem)
      ctx.fillStyle = colors.text;
      ctx.font = `500 11px ${this.options.fontFamily}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const hoursX = [0, 3, 6, 9, 12, 15, 18, 21];
      const xShift = 6; // Desloca suavemente para a direita

      hoursX.forEach(hr => {
        ctx.fillText(`${String(hr).padStart(2, '0')}h`, getX(hr) + xShift, yAxis + 9);
      });
    }

    drawSpline(ctx, points) {
      if (!points.length) return;
      for (let i = 0; i < points.length - 1; i++) {
        const p0 = points[Math.max(0, i - 1)];
        const p1 = points[i];
        const p2 = points[i + 1];
        const p3 = points[Math.min(points.length - 1, i + 2)];
        const cp1x = p1.x + (p2.x - p0.x) / 6;
        const cp1y = p1.y + (p2.y - p0.y) / 6;
        const cp2x = p2.x - (p3.x - p1.x) / 6;
        const cp2y = p2.y - (p3.y - p1.y) / 6;
        ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y);
      }
    }

    drawCleanTooltip(point, colors, pad, w) {
      const ctx = this.ctx;
      const text = `${point.val.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} °C`;

      ctx.font = `600 12px ${this.options.fontFamily}`;
      const pillW = ctx.measureText(text).width + 18;
      const pillH = 26;

      let pillX = point.x - pillW / 2;
      if (pillX < pad.left) pillX = pad.left;
      if (pillX + pillW > w - pad.right) pillX = w - pad.right - pillW;

      let pillY = point.y - pillH - 10;
      if (pillY < 6) pillY = point.y + 14;

      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.12)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 3;
      ctx.beginPath();
      this.roundRect(ctx, pillX, pillY, pillW, pillH, 13);
      ctx.fillStyle = colors.cardBg;
      ctx.fill();
      ctx.strokeStyle = colors.cardBorder;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = colors.textStrong;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, pillX + pillW / 2, pillY + pillH / 2);
    }

    // Pill flutuante que exibe horário e variação da seleção no topo do gráfico
    drawRangePill(range, delta, deltaPct, xStart, xEnd, pad, colors) {
      const ctx = this.ctx;
      const sign = delta >= 0 ? '+' : '';
      const arrow = delta > 0 ? '▲' : (delta < 0 ? '▼' : '—');
      const startStr = `${String(range.startHour).padStart(2, '0')}h`;
      const endStr = `${String(range.endHour).padStart(2, '0')}h`;
      const text = `${startStr}–${endStr}: ${sign}${delta.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} °C (${sign}${deltaPct.toFixed(2)}%) ${arrow}`;

      ctx.font = `600 11px ${this.options.fontFamily}`;
      const pillW = ctx.measureText(text).width + 20;
      const pillH = 24;
      const midX = (xStart + xEnd) / 2;
      let pillX = midX - pillW / 2;
      if (pillX < pad.left) pillX = pad.left;
      if (pillX + pillW > this.width - pad.right) pillX = this.width - pad.right - pillW;

      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.15)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 2;
      ctx.beginPath();
      this.roundRect(ctx, pillX, pad.top + 4, pillW, pillH, 12);
      ctx.fillStyle = colors.cardBg;
      ctx.fill();
      ctx.strokeStyle = delta > 0 ? colors.alertHeat : (delta < 0 ? colors.comfortCool : colors.cardBorder);
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = delta > 0 ? colors.alertHeat : (delta < 0 ? colors.comfortCool : colors.textStrong);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, pillX + pillW / 2, pad.top + 4 + pillH / 2);
    }

    roundRect(ctx, x, y, width, height, radius) {
      if (typeof ctx.roundRect === 'function') {
        ctx.beginPath();
        ctx.roundRect(x, y, width, height, radius);
        ctx.closePath();
        return;
      }
      ctx.beginPath();
      ctx.moveTo(x + radius, y);
      ctx.lineTo(x + width - radius, y);
      ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
      ctx.lineTo(x + width, y + height - radius);
      ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
      ctx.lineTo(x + radius, y + height);
      ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
      ctx.lineTo(x, y + radius);
      ctx.quadraticCurveTo(x, y, x + radius, y);
      ctx.closePath();
    }

    exportPNG() {
      return this.canvas.toDataURL('image/png');
    }
  }

  return ChartEngine;
});
