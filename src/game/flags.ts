import { COUNTRY_META, hashCode } from './countryMeta';
import { getCustomFlag } from './empires';
import { CountryMood } from './types';

function drawStripesH(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, colors: string[]) {
  const d = r * 2;
  const step = d / colors.length;
  for (let i = 0; i < colors.length; i++) {
    ctx.fillStyle = colors[i];
    ctx.fillRect(x - r, y - r + i * step, d, step + 0.6);
  }
}

function drawStripesV(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, colors: string[]) {
  const d = r * 2;
  const step = d / colors.length;
  for (let i = 0; i < colors.length; i++) {
    ctx.fillStyle = colors[i];
    ctx.fillRect(x - r + i * step, y - r, step + 0.6, d);
  }
}

function drawStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, outerR: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rad = i % 2 === 0 ? outerR : outerR * 0.42;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

export function drawFlagContent(ctx: CanvasRenderingContext2D, iso: string, x: number, y: number, r: number) {
  const d = r * 2;
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();

  const custom = getCustomFlag(iso);
  if (custom) {
    if (custom.pattern === 'tricolor') {
      drawStripesH(ctx, x, y, r, [custom.primaryColor, custom.secondaryColor, custom.accentColor]);
    } else if (custom.pattern === 'bicolor') {
      drawStripesV(ctx, x, y, r, [custom.primaryColor, custom.secondaryColor]);
      drawStar(ctx, x, y, r * 0.34, custom.accentColor);
    } else if (custom.pattern === 'stripes') {
      drawStripesH(ctx, x, y, r, [
        custom.primaryColor,
        custom.secondaryColor,
        custom.primaryColor,
        custom.secondaryColor,
        custom.primaryColor,
      ]);
      ctx.fillStyle = custom.accentColor;
      ctx.fillRect(x - r, y - r, r, r);
    } else if (custom.pattern === 'cross') {
      ctx.fillStyle = custom.primaryColor;
      ctx.fillRect(x - r, y - r, d, d);
      ctx.fillStyle = custom.secondaryColor;
      ctx.fillRect(x - r * 0.28, y - r, r * 0.56, d);
      ctx.fillRect(x - r, y - r * 0.28, d, r * 0.56);
      ctx.fillStyle = custom.accentColor;
      ctx.fillRect(x - r * 0.14, y - r, r * 0.28, d);
      ctx.fillRect(x - r, y - r * 0.14, d, r * 0.28);
    } else if (custom.pattern === 'crescent') {
      ctx.fillStyle = custom.primaryColor;
      ctx.fillRect(x - r, y - r, d, d);
      ctx.fillStyle = custom.secondaryColor;
      ctx.beginPath();
      ctx.arc(x - r * 0.08, y, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = custom.primaryColor;
      ctx.beginPath();
      ctx.arc(x + r * 0.1, y, r * 0.36, 0, Math.PI * 2);
      ctx.fill();
      drawStar(ctx, x + r * 0.34, y - r * 0.02, r * 0.2, custom.accentColor);
    } else {
      ctx.fillStyle = custom.primaryColor;
      ctx.fillRect(x - r, y - r, d, d);
      ctx.fillStyle = custom.secondaryColor;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.48, 0, Math.PI * 2);
      ctx.fill();
      drawStar(ctx, x, y, r * 0.32, custom.accentColor);
    }
    ctx.restore();
    return;
  }

  switch (iso) {
    case '860': {
      // Uzbekistan: sky blue, thin red, white, thin red, green + crescent & stars
      drawStripesH(ctx, x, y, r, ['#1eb5e0', '#ffffff', '#1eb53a']);
      ctx.fillStyle = '#ce1126';
      ctx.fillRect(x - r, y - r * 0.34, d, r * 0.085);
      ctx.fillRect(x - r, y + r * 0.255, d, r * 0.085);
      // Crescent
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x - r * 0.42, y - r * 0.62, r * 0.17, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1eb5e0';
      ctx.beginPath();
      ctx.arc(x - r * 0.35, y - r * 0.62, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      // Stars cluster
      ctx.fillStyle = '#ffffff';
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 3 - (row === 0 ? 1 : 0); col++) {
          ctx.beginPath();
          ctx.arc(x - r * 0.16 + col * r * 0.15 + (row === 0 ? r * 0.15 : 0), y - r * 0.72 + row * r * 0.12, r * 0.036, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case '398': {
      // Kazakhstan
      ctx.fillStyle = '#00afca';
      ctx.fillRect(x - r, y - r, d, d);
      ctx.fillStyle = '#fec50c';
      ctx.beginPath();
      ctx.arc(x, y - r * 0.12, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      // Sun rays
      ctx.strokeStyle = '#fec50c';
      ctx.lineWidth = Math.max(1, r * 0.07);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(a) * r * 0.34, y - r * 0.12 + Math.sin(a) * r * 0.34);
        ctx.lineTo(x + Math.cos(a) * r * 0.48, y - r * 0.12 + Math.sin(a) * r * 0.48);
        ctx.stroke();
      }
      // Left ornament bar
      ctx.fillRect(x - r * 0.88, y - r, r * 0.13, d);
      break;
    }
    case '643': {
      drawStripesH(ctx, x, y, r, ['#ffffff', '#0039a6', '#d52b1e']);
      break;
    }
    case '156': {
      ctx.fillStyle = '#de2910';
      ctx.fillRect(x - r, y - r, d, d);
      drawStar(ctx, x - r * 0.45, y - r * 0.42, r * 0.24, '#ffde00');
      drawStar(ctx, x - r * 0.14, y - r * 0.62, r * 0.08, '#ffde00');
      drawStar(ctx, x - r * 0.06, y - r * 0.42, r * 0.08, '#ffde00');
      drawStar(ctx, x - r * 0.15, y - r * 0.22, r * 0.08, '#ffde00');
      break;
    }
    case '840': {
      drawStripesH(ctx, x, y, r, ['#b22234', '#ffffff', '#b22234', '#ffffff', '#b22234', '#ffffff', '#b22234']);
      ctx.fillStyle = '#3c3b6e';
      ctx.fillRect(x - r, y - r, r * 1.05, r * 1.05);
      ctx.fillStyle = '#ffffff';
      for (let ry = 0; ry < 3; ry++) {
        for (let rx = 0; rx < 3; rx++) {
          ctx.beginPath();
          ctx.arc(x - r * 0.78 + rx * r * 0.26, y - r * 0.78 + ry * r * 0.26, r * 0.05, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case '124': {
      ctx.fillStyle = '#ff0000';
      ctx.fillRect(x - r, y - r, d, d);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - r * 0.5, y - r, r, d);
      // Stylized maple leaf
      ctx.fillStyle = '#ff0000';
      ctx.beginPath();
      ctx.moveTo(x, y - r * 0.48);
      ctx.lineTo(x + r * 0.15, y - r * 0.16);
      ctx.lineTo(x + r * 0.34, y - r * 0.2);
      ctx.lineTo(x + r * 0.22, y + r * 0.12);
      ctx.lineTo(x + r * 0.06, y + r * 0.16);
      ctx.lineTo(x + r * 0.06, y + r * 0.42);
      ctx.lineTo(x - r * 0.06, y + r * 0.42);
      ctx.lineTo(x - r * 0.06, y + r * 0.16);
      ctx.lineTo(x - r * 0.22, y + r * 0.12);
      ctx.lineTo(x - r * 0.34, y - r * 0.2);
      ctx.lineTo(x - r * 0.15, y - r * 0.16);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case '076': {
      ctx.fillStyle = '#009c3b';
      ctx.fillRect(x - r, y - r, d, d);
      ctx.fillStyle = '#ffdf00';
      ctx.beginPath();
      ctx.moveTo(x, y - r * 0.62);
      ctx.lineTo(x + r * 0.72, y);
      ctx.lineTo(x, y + r * 0.62);
      ctx.lineTo(x - r * 0.72, y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#002776';
      ctx.beginPath();
      ctx.arc(x, y, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case '804': {
      drawStripesH(ctx, x, y, r, ['#0057b7', '#ffd700']);
      break;
    }
    case '616': {
      drawStripesH(ctx, x, y, r, ['#ffffff', '#dc143c']);
      break;
    }
    case '276': {
      drawStripesH(ctx, x, y, r, ['#1a1a1a', '#dd0000', '#ffce00']);
      break;
    }
    case '250': {
      drawStripesV(ctx, x, y, r, ['#002395', '#ffffff', '#ed2939']);
      break;
    }
    case '380': {
      drawStripesV(ctx, x, y, r, ['#009246', '#ffffff', '#ce2b37']);
      break;
    }
    case '724': {
      drawStripesH(ctx, x, y, r, ['#aa151b', '#f1bf00', '#f1bf00', '#aa151b']);
      break;
    }
    case '826': {
      ctx.fillStyle = '#012169';
      ctx.fillRect(x - r, y - r, d, d);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = r * 0.36;
      ctx.beginPath();
      ctx.moveTo(x - r, y - r);
      ctx.lineTo(x + r, y + r);
      ctx.moveTo(x + r, y - r);
      ctx.lineTo(x - r, y + r);
      ctx.stroke();
      ctx.strokeStyle = '#c8102e';
      ctx.lineWidth = r * 0.16;
      ctx.beginPath();
      ctx.moveTo(x - r, y - r);
      ctx.lineTo(x + r, y + r);
      ctx.moveTo(x + r, y - r);
      ctx.lineTo(x - r, y + r);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - r * 0.22, y - r, r * 0.44, d);
      ctx.fillRect(x - r, y - r * 0.22, d, r * 0.44);
      ctx.fillStyle = '#c8102e';
      ctx.fillRect(x - r * 0.12, y - r, r * 0.24, d);
      ctx.fillRect(x - r, y - r * 0.12, d, r * 0.24);
      break;
    }
    case '792': {
      ctx.fillStyle = '#e30a17';
      ctx.fillRect(x - r, y - r, d, d);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x - r * 0.12, y, r * 0.38, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e30a17';
      ctx.beginPath();
      ctx.arc(x + r * 0.02, y, r * 0.31, 0, Math.PI * 2);
      ctx.fill();
      drawStar(ctx, x + r * 0.34, y, r * 0.16, '#ffffff');
      break;
    }
    case '356': {
      drawStripesH(ctx, x, y, r, ['#ff9933', '#ffffff', '#138808']);
      ctx.strokeStyle = '#000080';
      ctx.lineWidth = Math.max(1, r * 0.07);
      ctx.beginPath();
      ctx.arc(x, y, r * 0.19, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case '586': {
      ctx.fillStyle = '#01411c';
      ctx.fillRect(x - r, y - r, d, d);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - r, y - r, r * 0.55, d);
      ctx.beginPath();
      ctx.arc(x + r * 0.25, y, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#01411c';
      ctx.beginPath();
      ctx.arc(x + r * 0.34, y - r * 0.06, r * 0.27, 0, Math.PI * 2);
      ctx.fill();
      drawStar(ctx, x + r * 0.42, y - r * 0.24, r * 0.12, '#ffffff');
      break;
    }
    case '004': {
      drawStripesV(ctx, x, y, r, ['#111111', '#bf0000', '#007a36']);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x, y, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case '364': {
      drawStripesH(ctx, x, y, r, ['#239f40', '#ffffff', '#da0000']);
      ctx.fillStyle = '#da0000';
      ctx.beginPath();
      ctx.arc(x, y, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case '795': {
      ctx.fillStyle = '#28ae60';
      ctx.fillRect(x - r, y - r, d, d);
      ctx.fillStyle = '#a61c2e';
      ctx.fillRect(x - r * 0.62, y - r, r * 0.3, d);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x + r * 0.08, y - r * 0.36, r * 0.19, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#28ae60';
      ctx.beginPath();
      ctx.arc(x + r * 0.01, y - r * 0.36, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case '417': {
      ctx.fillStyle = '#e8112d';
      ctx.fillRect(x - r, y - r, d, d);
      ctx.fillStyle = '#ffef00';
      ctx.beginPath();
      ctx.arc(x, y - r * 0.08, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e8112d';
      ctx.lineWidth = Math.max(1, r * 0.08);
      ctx.beginPath();
      ctx.arc(x, y - r * 0.08, r * 0.18, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case '762': {
      drawStripesH(ctx, x, y, r, ['#cc0000', '#ffffff', '#006600']);
      ctx.fillStyle = '#f8c300';
      ctx.beginPath();
      ctx.arc(x, y, r * 0.15, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case '682': {
      ctx.fillStyle = '#006c35';
      ctx.fillRect(x - r, y - r, d, d);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - r * 0.5, y + r * 0.18, r, r * 0.11);
      ctx.fillRect(x - r * 0.42, y - r * 0.25, r * 0.84, r * 0.14);
      break;
    }
    case '818': {
      drawStripesH(ctx, x, y, r, ['#ce1126', '#ffffff', '#111111']);
      ctx.fillStyle = '#c09300';
      ctx.beginPath();
      ctx.arc(x, y, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case '434': {
      drawStripesH(ctx, x, y, r, ['#e70013', '#111111', '#111111', '#239e46']);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x, y, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case '012': {
      drawStripesV(ctx, x, y, r, ['#006233', '#ffffff']);
      ctx.fillStyle = '#d21034';
      ctx.beginPath();
      ctx.arc(x, y, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x + r * 0.1, y, r * 0.27, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case '392': {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - r, y - r, d, d);
      ctx.fillStyle = '#bc002d';
      ctx.beginPath();
      ctx.arc(x, y, r * 0.42, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case '410': {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - r, y - r, d, d);
      ctx.fillStyle = '#cd2e3a';
      ctx.beginPath();
      ctx.arc(x, y, r * 0.38, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#0047a0';
      ctx.beginPath();
      ctx.arc(x, y, r * 0.38, 0, Math.PI);
      ctx.fill();
      break;
    }
    case '484': {
      drawStripesV(ctx, x, y, r, ['#006847', '#ffffff', '#ce1126']);
      ctx.fillStyle = '#6c4928';
      ctx.beginPath();
      ctx.arc(x, y, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case '032': {
      drawStripesH(ctx, x, y, r, ['#74acdf', '#ffffff', '#74acdf']);
      ctx.fillStyle = '#f6b40e';
      ctx.beginPath();
      ctx.arc(x, y, r * 0.18, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case '170': {
      drawStripesH(ctx, x, y, r, ['#fcd116', '#fcd116', '#003893', '#ce1126']);
      break;
    }
    case '604': {
      drawStripesV(ctx, x, y, r, ['#d91023', '#ffffff', '#d91023']);
      break;
    }
    case '152': {
      drawStripesH(ctx, x, y, r, ['#ffffff', '#d52b1e']);
      ctx.fillStyle = '#0039a6';
      ctx.fillRect(x - r, y - r, r, r);
      drawStar(ctx, x - r * 0.45, y - r * 0.45, r * 0.2, '#ffffff');
      break;
    }
    case '036':
    case '554': {
      ctx.fillStyle = '#00008b';
      ctx.fillRect(x - r, y - r, d, d);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = r * 0.18;
      ctx.beginPath();
      ctx.moveTo(x - r, y - r);
      ctx.lineTo(x, y);
      ctx.moveTo(x, y - r);
      ctx.lineTo(x - r, y);
      ctx.stroke();
      ctx.fillStyle = '#ff0000';
      ctx.fillRect(x - r * 0.6, y - r, r * 0.16, r);
      ctx.fillRect(x - r, y - r * 0.6, r, r * 0.16);
      drawStar(ctx, x + r * 0.45, y - r * 0.25, r * 0.12, '#ffffff');
      drawStar(ctx, x + r * 0.35, y + r * 0.35, r * 0.14, '#ffffff');
      drawStar(ctx, x - r * 0.35, y + r * 0.4, r * 0.18, '#ffffff');
      break;
    }
    case '360': {
      drawStripesH(ctx, x, y, r, ['#ff0000', '#ffffff']);
      break;
    }
    case '304': {
      // Greenland
      drawStripesH(ctx, x, y, r, ['#ffffff', '#d00c33']);
      ctx.fillStyle = '#d00c33';
      ctx.beginPath();
      ctx.arc(x - r * 0.18, y, r * 0.42, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x - r * 0.18, y, r * 0.42, 0, Math.PI);
      ctx.fill();
      break;
    }
    case '752': {
      ctx.fillStyle = '#006aa7';
      ctx.fillRect(x - r, y - r, d, d);
      ctx.fillStyle = '#fecc00';
      ctx.fillRect(x - r * 0.38, y - r, r * 0.26, d);
      ctx.fillRect(x - r, y - r * 0.13, d, r * 0.26);
      break;
    }
    case '578': {
      ctx.fillStyle = '#ba0c2f';
      ctx.fillRect(x - r, y - r, d, d);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - r * 0.42, y - r, r * 0.36, d);
      ctx.fillRect(x - r, y - r * 0.18, d, r * 0.36);
      ctx.fillStyle = '#00205b';
      ctx.fillRect(x - r * 0.32, y - r, r * 0.16, d);
      ctx.fillRect(x - r, y - r * 0.08, d, r * 0.16);
      break;
    }
    case '246': {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - r, y - r, d, d);
      ctx.fillStyle = '#003580';
      ctx.fillRect(x - r * 0.38, y - r, r * 0.26, d);
      ctx.fillRect(x - r, y - r * 0.13, d, r * 0.26);
      break;
    }
    case '208': {
      ctx.fillStyle = '#c60c30';
      ctx.fillRect(x - r, y - r, d, d);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - r * 0.38, y - r, r * 0.24, d);
      ctx.fillRect(x - r, y - r * 0.12, d, r * 0.24);
      break;
    }
    case '756': {
      ctx.fillStyle = '#ff0000';
      ctx.fillRect(x - r, y - r, d, d);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - r * 0.16, y - r * 0.5, r * 0.32, r);
      ctx.fillRect(x - r * 0.5, y - r * 0.16, r, r * 0.32);
      break;
    }
    case '704': {
      ctx.fillStyle = '#da251d';
      ctx.fillRect(x - r, y - r, d, d);
      drawStar(ctx, x, y, r * 0.42, '#ffff00');
      break;
    }
    case '764': {
      drawStripesH(ctx, x, y, r, ['#a51931', '#f4f5f8', '#2d2a4a', '#2d2a4a', '#f4f5f8', '#a51931']);
      break;
    }
    case '458': {
      drawStripesH(ctx, x, y, r, ['#cc0001', '#ffffff', '#cc0001', '#ffffff', '#cc0001', '#ffffff']);
      ctx.fillStyle = '#010066';
      ctx.fillRect(x - r, y - r, r * 1.05, r * 1.05);
      ctx.fillStyle = '#ffcc00';
      ctx.beginPath();
      ctx.arc(x - r * 0.45, y - r * 0.45, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case '608': {
      drawStripesH(ctx, x, y, r, ['#0038a8', '#ce1126']);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(x - r, y - r);
      ctx.lineTo(x + r * 0.1, y);
      ctx.lineTo(x - r, y + r);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fcd116';
      ctx.beginPath();
      ctx.arc(x - r * 0.55, y, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case '566': {
      drawStripesV(ctx, x, y, r, ['#008751', '#ffffff', '#008751']);
      break;
    }
    case '710': {
      drawStripesH(ctx, x, y, r, ['#e03c31', '#ffffff', '#001489']);
      ctx.fillStyle = '#007749';
      ctx.beginPath();
      ctx.moveTo(x - r, y - r);
      ctx.lineTo(x + r * 0.15, y);
      ctx.lineTo(x - r, y + r);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case '376': {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - r, y - r, d, d);
      ctx.fillStyle = '#0038b8';
      ctx.fillRect(x - r, y - r * 0.65, d, r * 0.2);
      ctx.fillRect(x - r, y + r * 0.45, d, r * 0.2);
      ctx.strokeStyle = '#0038b8';
      ctx.lineWidth = Math.max(1, r * 0.08);
      ctx.beginPath();
      ctx.arc(x, y, r * 0.24, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case '300': {
      drawStripesH(ctx, x, y, r, ['#0d5eaf', '#ffffff', '#0d5eaf', '#ffffff', '#0d5eaf']);
      ctx.fillStyle = '#0d5eaf';
      ctx.fillRect(x - r, y - r, r, r);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - r * 0.6, y - r, r * 0.2, r);
      ctx.fillRect(x - r, y - r * 0.6, r, r * 0.2);
      break;
    }
    case '496': {
      drawStripesV(ctx, x, y, r, ['#c4272f', '#015197', '#c4272f']);
      ctx.fillStyle = '#f9cf02';
      ctx.beginPath();
      ctx.arc(x - r * 0.62, y, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case '368': {
      drawStripesH(ctx, x, y, r, ['#ce1126', '#ffffff', '#111111']);
      break;
    }
    case '528': {
      drawStripesH(ctx, x, y, r, ['#ae1c28', '#ffffff', '#21468b']);
      break;
    }
    case '056': {
      drawStripesV(ctx, x, y, r, ['#111111', '#fae042', '#ed2939']);
      break;
    }
    case '620': {
      drawStripesV(ctx, x, y, r, ['#006600', '#ff0000', '#ff0000']);
      break;
    }
    case '372': {
      drawStripesV(ctx, x, y, r, ['#169b62', '#ffffff', '#ff883e']);
      break;
    }
    case '112': {
      drawStripesH(ctx, x, y, r, ['#c8313e', '#c8313e', '#4aa657']);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - r, y - r, r * 0.28, d);
      break;
    }
    case '642': {
      drawStripesV(ctx, x, y, r, ['#002b7f', '#fcd116', '#ce1126']);
      break;
    }
    case '348': {
      drawStripesH(ctx, x, y, r, ['#cd2a3e', '#ffffff', '#436f4d']);
      break;
    }
    case '040': {
      drawStripesH(ctx, x, y, r, ['#ed2939', '#ffffff', '#ed2939']);
      break;
    }
    case '203': {
      drawStripesH(ctx, x, y, r, ['#ffffff', '#d7141a']);
      ctx.fillStyle = '#11457e';
      ctx.beginPath();
      ctx.moveTo(x - r, y - r);
      ctx.lineTo(x + r * 0.05, y);
      ctx.lineTo(x - r, y + r);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case '504': {
      ctx.fillStyle = '#c1272d';
      ctx.fillRect(x - r, y - r, d, d);
      drawStar(ctx, x, y, r * 0.28, '#006233');
      break;
    }
    case '788': {
      ctx.fillStyle = '#e70013';
      ctx.fillRect(x - r, y - r, d, d);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x, y, r * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e70013';
      ctx.beginPath();
      ctx.arc(x + r * 0.05, y, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    default: {
      const meta = COUNTRY_META[iso];
      if (meta?.stripes) {
        if (meta.vertical) drawStripesV(ctx, x, y, r, meta.stripes);
        else drawStripesH(ctx, x, y, r, meta.stripes);
      } else {
        const h = hashCode(iso);
        const palette = ['#d52b1e', '#0057b7', '#2e9e4e', '#f5c518', '#ffffff', '#e07a28', '#1eb5e0'];
        const c1 = meta?.color || palette[h % palette.length];
        const c2 = palette[(h + 2) % palette.length];
        const c3 = palette[(h + 4) % palette.length];
        if (h % 3 === 0) drawStripesV(ctx, x, y, r, [c1, c2, c3]);
        else drawStripesH(ctx, x, y, r, [c1, c2, c3]);
      }
      break;
    }
  }

  ctx.restore();
}

export function drawCrown(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#facc15';
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = Math.max(1.2, size * 0.1);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-size * 0.72, size * 0.3);
  ctx.lineTo(-size * 0.85, -size * 0.42);
  ctx.lineTo(-size * 0.28, -size * 0.02);
  ctx.lineTo(0, -size * 0.62);
  ctx.lineTo(size * 0.28, -size * 0.02);
  ctx.lineTo(size * 0.85, -size * 0.42);
  ctx.lineTo(size * 0.72, size * 0.3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(0, size * 0.05, size * 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCountryballAccessory(
  ctx: CanvasRenderingContext2D,
  iso: string,
  x: number,
  y: number,
  r: number,
  isKing: boolean
) {
  if (r < 9) return;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Signature national hats & glasses (drawn unless king crown sits right on top; glasses always show!)
  if (iso === '840') {
    // USA cool black aviator sunglasses
    const ey = y + r * 0.02;
    ctx.fillStyle = '#0b1020';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = Math.max(1, r * 0.07);
    ctx.beginPath();
    ctx.roundRect(x - r * 0.58, ey - r * 0.22, r * 0.48, r * 0.38, r * 0.14);
    ctx.roundRect(x + r * 0.1, ey - r * 0.22, r * 0.48, r * 0.38, r * 0.14);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#0b1020';
    ctx.lineWidth = Math.max(1.2, r * 0.08);
    ctx.beginPath();
    ctx.moveTo(x - r * 0.1, ey - r * 0.08);
    ctx.lineTo(x + r * 0.1, ey - r * 0.08);
    ctx.stroke();
    // Crisp specular glint
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = Math.max(0.8, r * 0.05);
    ctx.beginPath();
    ctx.moveTo(x - r * 0.45, ey - r * 0.12);
    ctx.lineTo(x - r * 0.26, ey + r * 0.06);
    ctx.moveTo(x + r * 0.23, ey - r * 0.12);
    ctx.lineTo(x + r * 0.42, ey + r * 0.06);
    ctx.stroke();
  }

  if (iso === '826') {
    // UK golden monocle on right eye
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = Math.max(1.2, r * 0.075);
    ctx.beginPath();
    ctx.arc(x + r * 0.28, y + r * 0.04, r * 0.26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + r * 0.54, y + r * 0.1);
    ctx.quadraticCurveTo(x + r * 0.7, y + r * 0.4, x + r * 0.55, y + r * 0.62);
    ctx.stroke();
  }

  if (isKing) {
    ctx.restore();
    return;
  }

  ctx.strokeStyle = '#0f1222';
  ctx.lineWidth = Math.max(1.2, r * 0.08);

  switch (iso) {
    case '860': {
      // Uzbekistan authentic black-and-white patterned DO'PPI!
      const hy = y - r * 0.86;
      ctx.fillStyle = '#151624';
      ctx.beginPath();
      ctx.moveTo(x - r * 0.68, hy + r * 0.16);
      ctx.lineTo(x - r * 0.54, hy - r * 0.34);
      ctx.lineTo(x, hy - r * 0.44);
      ctx.lineTo(x + r * 0.54, hy - r * 0.34);
      ctx.lineTo(x + r * 0.68, hy + r * 0.16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // White embroidered bodom (almond) motifs on do'ppi
      ctx.fillStyle = '#f8fafc';
      [-0.36, 0, 0.36].forEach((ox) => {
        ctx.beginPath();
        ctx.ellipse(x + r * ox, hy - r * 0.08, r * 0.08, r * 0.14, ox * 0.7, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = Math.max(0.8, r * 0.04);
      ctx.beginPath();
      ctx.moveTo(x - r * 0.64, hy + r * 0.1);
      ctx.lineTo(x + r * 0.64, hy + r * 0.1);
      ctx.stroke();
      break;
    }
    case '643': {
      // Russia cozy brown fur ushanka with red star
      const hy = y - r * 0.82;
      ctx.fillStyle = '#6b4f3a';
      ctx.beginPath();
      ctx.roundRect(x - r * 0.72, hy - r * 0.36, r * 1.44, r * 0.58, r * 0.22);
      ctx.fill();
      ctx.stroke();
      // Side earflaps
      ctx.beginPath();
      ctx.roundRect(x - r * 0.92, hy - r * 0.02, r * 0.3, r * 0.54, r * 0.12);
      ctx.roundRect(x + r * 0.62, hy - r * 0.02, r * 0.3, r * 0.54, r * 0.12);
      ctx.fill();
      ctx.stroke();
      // Center badge flap + red star
      ctx.fillStyle = '#8a684d';
      ctx.beginPath();
      ctx.roundRect(x - r * 0.45, hy - r * 0.12, r * 0.9, r * 0.34, r * 0.1);
      ctx.fill();
      ctx.stroke();
      drawStar(ctx, x, hy + r * 0.04, r * 0.13, '#ef4444');
      break;
    }
    case '826': {
      // UK classic black top hat
      const hy = y - r * 0.82;
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.roundRect(x - r * 0.5, hy - r * 0.78, r * 1.0, r * 0.82, r * 0.08);
      ctx.fill();
      ctx.stroke();
      // Ribbon
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(x - r * 0.48, hy - r * 0.16, r * 0.96, r * 0.16);
      // Brim
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.ellipse(x, hy + r * 0.05, r * 0.78, r * 0.15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case '792': {
      // Turkey iconic crimson fez with black tassel
      const hy = y - r * 0.85;
      ctx.fillStyle = '#b91c1c';
      ctx.beginPath();
      ctx.moveTo(x - r * 0.48, hy + r * 0.12);
      ctx.lineTo(x - r * 0.36, hy - r * 0.48);
      ctx.lineTo(x + r * 0.36, hy - r * 0.48);
      ctx.lineTo(x + r * 0.48, hy + r * 0.12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = Math.max(1.2, r * 0.08);
      ctx.beginPath();
      ctx.moveTo(x, hy - r * 0.48);
      ctx.quadraticCurveTo(x + r * 0.45, hy - r * 0.55, x + r * 0.56, hy - r * 0.12);
      ctx.stroke();
      break;
    }
    case '398': {
      // Kazakhstan stylized turquoise-gold nomad cap (kalpak)
      const hy = y - r * 0.84;
      ctx.fillStyle = '#0891b2';
      ctx.beginPath();
      ctx.moveTo(x - r * 0.68, hy + r * 0.16);
      ctx.quadraticCurveTo(x, hy - r * 0.72, x + r * 0.68, hy + r * 0.16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.roundRect(x - r * 0.74, hy + r * 0.02, r * 1.48, r * 0.18, r * 0.09);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case '250': {
      // France tilted navy beret
      ctx.fillStyle = '#1e3a8a';
      ctx.beginPath();
      ctx.ellipse(x - r * 0.14, y - r * 0.84, r * 0.72, r * 0.25, -0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(x - r * 0.22, y - r * 1.15, r * 0.12, r * 0.14);
      break;
    }
    case '156': {
      // China golden conical hat
      const hy = y - r * 0.76;
      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.moveTo(x - r * 1.02, hy + r * 0.1);
      ctx.lineTo(x, hy - r * 0.52);
      ctx.lineTo(x + r * 1.02, hy + r * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case '392': {
      // Japan hachimaki headband
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - r * 0.94, y - r * 0.58, r * 1.88, r * 0.22);
      ctx.strokeRect(x - r * 0.94, y - r * 0.58, r * 1.88, r * 0.22);
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(x, y - r * 0.47, r * 0.09, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case '124': {
      // Canada red/white beanie toque
      const hy = y - r * 0.8;
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(x, hy + r * 0.08, r * 0.65, Math.PI, 0);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.roundRect(x - r * 0.72, hy - r * 0.02, r * 1.44, r * 0.22, r * 0.1);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, hy - r * 0.6, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case '276': {
      // Germany olive steel helmet
      const hy = y - r * 0.76;
      ctx.fillStyle = '#4b5563';
      ctx.beginPath();
      ctx.arc(x, hy + r * 0.18, r * 0.74, Math.PI * 1.02, -Math.PI * 0.02);
      ctx.lineTo(x + r * 0.88, hy + r * 0.22);
      ctx.lineTo(x - r * 0.88, hy + r * 0.22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case '484': {
      // Mexico festive sombrero
      const hy = y - r * 0.78;
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.ellipse(x, hy + r * 0.06, r * 1.05, r * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.roundRect(x - r * 0.42, hy - r * 0.44, r * 0.84, r * 0.48, r * 0.18);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(x - r * 0.4, hy - r * 0.12, r * 0.8, r * 0.12);
      break;
    }
    case '682':
    case '784': {
      // White ghutra headwrap + black agal ring
      const hy = y - r * 0.78;
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(x, hy + r * 0.22, r * 0.78, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = Math.max(2, r * 0.14);
      ctx.beginPath();
      ctx.moveTo(x - r * 0.62, hy - r * 0.18);
      ctx.quadraticCurveTo(x, hy - r * 0.08, x + r * 0.62, hy - r * 0.18);
      ctx.stroke();
      break;
    }
    default:
      break;
  }

  ctx.restore();
}

export function drawCountryball(
  ctx: CanvasRenderingContext2D,
  iso: string,
  x: number,
  y: number,
  r: number,
  mood: CountryMood = 'neutral',
  isKing = false,
  isPlayer = false,
  hasShield = false,
  equippedHat = '',
  equippedAura = ''
) {
  ctx.save();

  // Rich grounded contact shadow
  ctx.fillStyle = 'rgba(6, 10, 32, 0.44)';
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.9, r * 0.86, r * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();

  // Equipped cosmetic aura ring
  if (equippedAura === 'aura_fire') {
    const g = ctx.createRadialGradient(x, y, r * 0.85, x, y, r * 1.55);
    g.addColorStop(0, 'rgba(249, 115, 22, 0.65)');
    g.addColorStop(0.55, 'rgba(239, 68, 68, 0.32)');
    g.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.55, 0, Math.PI * 2);
    ctx.fill();
  } else if (equippedAura === 'aura_neon') {
    const g = ctx.createRadialGradient(x, y, r * 0.85, x, y, r * 1.52);
    g.addColorStop(0, 'rgba(34, 211, 238, 0.65)');
    g.addColorStop(0.55, 'rgba(168, 85, 247, 0.34)');
    g.addColorStop(1, 'rgba(168, 85, 247, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.52, 0, Math.PI * 2);
    ctx.fill();
  } else if (equippedAura === 'aura_gold') {
    const g = ctx.createRadialGradient(x, y, r * 0.85, x, y, r * 1.52);
    g.addColorStop(0, 'rgba(250, 204, 21, 0.7)');
    g.addColorStop(0.6, 'rgba(245, 158, 11, 0.25)');
    g.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.52, 0, Math.PI * 2);
    ctx.fill();
  }

  // Player golden ring glow
  if (isPlayer) {
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
    ctx.lineWidth = Math.max(4, r * 0.34);
    ctx.beginPath();
    ctx.arc(x, y, r + r * 0.14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = Math.max(2.2, r * 0.16);
    ctx.beginPath();
    ctx.arc(x, y, r + r * 0.12, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Flag circle
  drawFlagContent(ctx, iso, x, y, r);

  // Polished 3D comic rim shading & specular highlight
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  const shadeGrad = ctx.createRadialGradient(x - r * 0.32, y - r * 0.38, r * 0.08, x, y, r * 1.15);
  shadeGrad.addColorStop(0, 'rgba(255,255,255,0.34)');
  shadeGrad.addColorStop(0.35, 'rgba(255,255,255,0.06)');
  shadeGrad.addColorStop(0.72, 'rgba(0,0,0,0)');
  shadeGrad.addColorStop(1, 'rgba(6,8,28,0.42)');
  ctx.fillStyle = shadeGrad;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  // Crisp glossy specular oval
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.36, y - r * 0.44, r * 0.28, r * 0.13, -0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Crisp comic black border
  ctx.strokeStyle = '#090c1c';
  ctx.lineWidth = Math.max(1.6, r * 0.12);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();

  // Shield energy bubble if active
  if (hasShield) {
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.9)';
    ctx.lineWidth = Math.max(2, r * 0.13);
    ctx.beginPath();
    ctx.arc(x, y, r * 1.32, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(34, 211, 238, 0.12)';
    ctx.fill();
  }

  // Expressive Countryball Eyes (skipped if covered by USA sunglasses)
  const ex = r * 0.28;
  const ey = y + r * 0.04;
  const erX = r * 0.19;
  const erY = mood === 'panic' ? r * 0.22 : r * 0.24;

  const drawEye = (cx: number, isLeft: boolean) => {
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0f1222';
    ctx.lineWidth = Math.max(1.1, r * 0.085);
    ctx.beginPath();
    if (mood === 'angry') {
      const tilt = isLeft ? 0.3 : -0.3;
      ctx.ellipse(cx, ey, erX, erY * 0.88, tilt, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0f1222';
      ctx.beginPath();
      if (isLeft) {
        ctx.moveTo(cx - erX * 1.25, ey - erY * 0.95);
        ctx.lineTo(cx + erX * 1.15, ey - erY * 0.12);
        ctx.lineTo(cx + erX * 1.15, ey - erY * 0.55);
        ctx.lineTo(cx - erX * 1.25, ey - erY * 1.25);
      } else {
        ctx.moveTo(cx + erX * 1.25, ey - erY * 0.95);
        ctx.lineTo(cx - erX * 1.15, ey - erY * 0.12);
        ctx.lineTo(cx - erX * 1.15, ey - erY * 0.55);
        ctx.lineTo(cx + erX * 1.25, ey - erY * 1.25);
      }
      ctx.closePath();
      ctx.fill();
    } else if (mood === 'happy' || mood === 'king') {
      ctx.arc(cx, ey + r * 0.02, erX, Math.PI * 1.08, Math.PI * -0.08);
      ctx.stroke();
    } else {
      ctx.ellipse(cx, ey, erX, erY, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (mood === 'panic') {
        ctx.fillStyle = '#0f1222';
        ctx.beginPath();
        ctx.arc(cx, ey, r * 0.055, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  };

  if (r >= 6 && iso !== '840') {
    drawEye(x - ex, true);
    drawEye(x + ex, false);
  }

  // Countryball hat / sunglasses / monocle
  drawCountryballAccessory(ctx, iso, x, y, r, isKing);

  // Player shop cosmetic hats
  if (equippedHat && r >= 8) {
    if (equippedHat === 'crown') {
      drawCrown(ctx, x, y - r * 1.12, r * 0.56);
    } else if (equippedHat === 'halo') {
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = Math.max(2, r * 0.13);
      ctx.beginPath();
      ctx.ellipse(x, y - r * 1.16, r * 0.55, r * 0.16, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (equippedHat === 'helmet') {
      ctx.fillStyle = '#3f6212';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(x, y - r * 0.25, r * 0.88, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(x, y - r * 0.65, r * 0.12, 0, Math.PI * 2);
      ctx.fill();
    } else if (equippedHat === 'sunglasses') {
      ctx.fillStyle = '#020617';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(x - r * 0.58, y - r * 0.14, r * 0.5, r * 0.34, 4);
      ctx.roundRect(x + r * 0.08, y - r * 0.14, r * 0.5, r * 0.34, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(x - r * 0.08, y - r * 0.04, r * 0.16, r * 0.07);
    }
  }

  // King crown on #1 leader
  if (isKing && r >= 8 && equippedHat !== 'crown') {
    drawCrown(ctx, x + r * 0.06, y - r * 1.15, r * 0.54);
  }

  ctx.restore();
}
