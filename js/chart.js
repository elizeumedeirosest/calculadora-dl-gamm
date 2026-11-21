/**
 * High-DPI Interactive Chart Engine — Apple Style
 * Renderiza a curva suave do modelo GAMM com spline cúbica,
 * gradiente de preenchimento e cursor interativo de scrubbing.
 */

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
        padding: { top: 32, right: 28, bottom: 44, left: 64 },
        fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", sans-serif'
      }, options);

      this.data = [];
      this.selectedHour = 8;
      this.hoveredHour = null;
      this.isInteracting = false;

      this.initEvents();
      this.handleResize();
    }

    initEvents() {
      // Eventos de mouse e touch para scrubbing interativo
      const updatePointer = (clientX) => {
        const rect = this.canvas.getBoundingClientRect();
        const x = clientX - rect.left;
        const pad = this.options.padding;
        const availableWidth = rect.width - pad.left - pad.right;

        if (availableWidth <= 0) return;

        let ratio = (x - pad.left) / availableWidth;
        ratio = Math.max(0, Math.min(1, ratio));
        const hour = Math.round(ratio * 23);

        if (this.hoveredHour !== hour) {
          this.hoveredHour = hour;
          this.render();
        }
      };

      this.canvas.addEventListener('mousemove', (e) => {
        this.isInteracting = true;
        updatePointer(e.clientX);
      });

      this.canvas.addEventListener('mouseleave', () => {
        this.isInteracting = false;
        this.hoveredHour = null;
        this.render();
      });

      this.canvas.addEventListener('click', (e) => {
        updatePointer(e.clientX);
        if (this.hoveredHour !== null && typeof this.options.onHourSelect === 'function') {
          this.selectedHour = this.hoveredHour;
          this.options.onHourSelect(this.selectedHour);
        }
      });

      // Suporte Touch para dispositivos móveis
      this.canvas.addEventListener('touchstart', (e) => {
        if (e.touches.length > 0) {
          this.isInteracting = true;
          updatePointer(e.touches[0].clientX);
        }
      }, { passive: true });

      this.canvas.addEventListener('touchmove', (e) => {
        if (e.touches.length > 0) {
          this.isInteracting = true;
          updatePointer(e.touches[0].clientX);
        }
      }, { passive: true });

      this.canvas.addEventListener('touchend', () => {
        this.isInteracting = false;
        if (this.hoveredHour !== null && typeof this.options.onHourSelect === 'function') {
          this.selectedHour = this.hoveredHour;
          this.options.onHourSelect(this.selectedHour);
        }
        this.hoveredHour = null;
        this.render();
      });

      // Observer de redimensionamento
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
      this.render();
    }

    getThemeColors() {
      const isDark = document.documentElement.getAttribute('data-theme') === 'dark' ||
        (!document.documentElement.getAttribute('data-theme') && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);

      return {
        isDark,
        accent: isDark ? '#2997ff' : '#0071e3',
        grid: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)',
        text: isDark ? '#86868b' : '#6e6e73',
        textStrong: isDark ? '#f5f5f7' : '#1d1d1f',
        cardBg: isDark ? 'rgba(28, 28, 30, 0.95)' : 'rgba(255, 255, 255, 0.95)',
        cardBorder: isDark ? 'rgba(255, 255, 255, 0.15)' : 'rgba(0, 0, 0, 0.1)',
        activeRing: isDark ? '#000000' : '#ffffff',
        trough: '#34c759',
        peak: '#ff9500'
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

      ctx.clearRect(0, 0, w, h);

      // Encontrar min e max com margem de respiração vertical (15%)
      const values = this.data.map(d => d.dl);
      const rawMin = Math.min(...values);
      const rawMax = Math.max(...values);
      const span = (rawMax - rawMin) || 1;
      const yMin = rawMin - span * 0.15;
      const yMax = rawMax + span * 0.15;

      const getX = (hour) => pad.left + (hour / 23) * chartW;
      const getY = (val) => pad.top + ((yMax - val) / (yMax - yMin)) * chartH;

      // 1. Grid horizontal suave e labels de valor Y
      const gridSteps = 4;
      ctx.lineWidth = 1;
      ctx.strokeStyle = colors.grid;
      ctx.fillStyle = colors.text;
      ctx.font = `11px ${this.options.fontFamily}`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';

      for (let i = 0; i <= gridSteps; i++) {
        const val = yMax - ((yMax - yMin) / gridSteps) * i;
        const y = pad.top + (chartH / gridSteps) * i;

        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(w - pad.right, y);
        ctx.stroke();

        ctx.fillText(val.toFixed(3), pad.left - 10, y);
      }

      // 2. Pontos coordenados para a curva
      const points = this.data.map((d, i) => ({
        x: getX(i),
        y: getY(d.dl),
        val: d.dl,
        hour: i
      }));

      // 3. Gradiente de preenchimento sob a curva
      const fillGradient = ctx.createLinearGradient(0, pad.top, 0, pad.top + chartH);
      fillGradient.addColorStop(0, colors.isDark ? 'rgba(41, 151, 255, 0.28)' : 'rgba(0, 113, 227, 0.20)');
      fillGradient.addColorStop(1, colors.isDark ? 'rgba(41, 151, 255, 0.00)' : 'rgba(0, 113, 227, 0.00)');

      ctx.beginPath();
      ctx.moveTo(points[0].x, pad.top + chartH);
      ctx.lineTo(points[0].x, points[0].y);

      // Spline cúbica suave (Catmull-Rom to Bezier)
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

      ctx.lineTo(points[points.length - 1].x, pad.top + chartH);
      ctx.closePath();
      ctx.fillStyle = fillGradient;
      ctx.fill();

      // 4. Linha principal do gráfico
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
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
      ctx.strokeStyle = colors.accent;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // 5. Linha média horizontal
      if (this.summary && this.summary.average) {
        const yAvg = getY(this.summary.average);
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = colors.isDark ? 'rgba(255, 255, 255, 0.25)' : 'rgba(0, 0, 0, 0.2)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pad.left, yAvg);
        ctx.lineTo(w - pad.right, yAvg);
        ctx.stroke();
        ctx.restore();
      }

      // 6. Eixo X e labels de hora
      ctx.fillStyle = colors.text;
      ctx.font = `11px ${this.options.fontFamily}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';

      const keyHours = [0, 3, 6, 9, 12, 15, 18, 21, 23];
      keyHours.forEach(h => {
        const x = getX(h);
        ctx.fillText(`${String(h).padStart(2, '0')}h`, x, pad.top + chartH + 10);
      });

      // 7. Marcadores discretos de nós
      points.forEach((p, idx) => {
        if (idx % 2 === 0 || idx === 23) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, 2, 0, Math.PI * 2);
          ctx.fillStyle = colors.accent;
          ctx.fill();
        }
      });

      // 8. Destaque da hora selecionada ou sob hover
      const targetHour = this.hoveredHour !== null ? this.hoveredHour : this.selectedHour;
      if (targetHour >= 0 && targetHour < points.length) {
        const activePoint = points[targetHour];

        // Linha vertical guia
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = colors.accent;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(activePoint.x, pad.top);
        ctx.lineTo(activePoint.x, pad.top + chartH);
        ctx.stroke();
        ctx.restore();

        // Círculo com halo de sombra
        ctx.beginPath();
        ctx.arc(activePoint.x, activePoint.y, 7, 0, Math.PI * 2);
        ctx.fillStyle = colors.accent;
        ctx.shadowColor = colors.accent;
        ctx.shadowBlur = 10;
        ctx.fill();
        ctx.shadowBlur = 0;

        ctx.beginPath();
        ctx.arc(activePoint.x, activePoint.y, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = colors.activeRing;
        ctx.fill();

        // Tooltip Flutuante estilo Apple Glass Pill
        this.drawTooltip(activePoint, colors, pad, w);
      }
    }

    drawTooltip(point, colors, pad, w) {
      const ctx = this.ctx;
      const hourStr = `${String(point.hour).padStart(2, '0')}:00`;
      const valStr = `DL: ${point.val.toFixed(4)}`;
      const text = `${hourStr}  •  ${valStr}`;

      ctx.font = `600 12px ${this.options.fontFamily}`;
      const textMetrics = ctx.measureText(text);
      const pillW = textMetrics.width + 24;
      const pillH = 28;

      let pillX = point.x - pillW / 2;
      // Prevenir corte nas laterais
      if (pillX < pad.left) pillX = pad.left;
      if (pillX + pillW > w - pad.right) pillX = w - pad.right - pillW;

      let pillY = point.y - pillH - 12;
      if (pillY < 6) {
        pillY = point.y + 16; // posiciona abaixo se ultrapassar o topo
      }

      // Caixa de vidro
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.15)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 4;

      ctx.beginPath();
      this.roundRect(ctx, pillX, pillY, pillW, pillH, 14);
      ctx.fillStyle = colors.cardBg;
      ctx.fill();
      ctx.strokeStyle = colors.cardBorder;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();

      // Texto do Tooltip
      ctx.fillStyle = colors.textStrong;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, pillX + pillW / 2, pillY + pillH / 2);
    }

    roundRect(ctx, x, y, width, height, radius) {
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
      // Exporta em alta resolução
      return this.canvas.toDataURL('image/png');
    }
  }

  return ChartEngine;
});
