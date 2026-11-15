// OrtoFlix · Black Friday — widget para o Scriptable
// Conta assinaturas NOVAS (não renovações) dos planos com "black" no nome.

const WORKER_URL = 'https://ortoflix-hotmart-proxy.flcerqueira.workers.dev';
const BF_MATCH = 'black';
const BF_INICIO = new Date(2026, 10, 15).getTime(); // 15/11/2026
const BF_FIM = new Date(2026, 11, 1).getTime();     // 01/12/2026 (não inclui)

function planLabel(s) {
  const name = (s.plan && s.plan.name || '').toLowerCase();
  const per = s.plan && s.plan.recurrency_period;
  if (name.includes('anual') || per >= 360) return 'anual';
  if (per >= 180) return 'semestral';
  return 'mensal';
}

function vazio() { return { total: 0, mensal: 0, semestral: 0, anual: 0 }; }

function calcular(items) {
  const d = new Date();
  const hoje0 = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const r = { hoje: vazio(), campanha: vazio(), atualizado: Date.now() };
  for (const s of items) {
    const t = s.accession_date;
    if (!t || t < BF_INICIO || t >= BF_FIM) continue;
    if (!((s.plan && s.plan.name || '').toLowerCase().includes(BF_MATCH))) continue;
    const p = planLabel(s);
    r.campanha.total++; r.campanha[p]++;
    if (t >= hoje0 && t < hoje0 + 86400000) { r.hoje.total++; r.hoje[p]++; }
  }
  return r;
}

async function carregar() {
  const fm = FileManager.local();
  const path = fm.joinPath(fm.documentsDirectory(), 'ortoflix-black-cache.json');
  try {
    const req = new Request(`${WORKER_URL}/?endpoint=subscriptions&fetchAll=true`);
    req.timeoutInterval = 25;
    const data = await req.loadJSON();
    const r = calcular(data.items || []);
    fm.writeString(path, JSON.stringify(r));
    return r;
  } catch (e) {
    if (fm.fileExists(path)) {
      const r = JSON.parse(fm.readString(path));
      r.offline = true;
      return r;
    }
    return null;
  }
}

function texto(stack, str, size, color, weight) {
  const t = stack.addText(str);
  t.textColor = new Color(color);
  t.font = weight === 'bold' ? Font.boldSystemFont(size) : Font.systemFont(size);
  return t;
}

async function montar() {
  const r = await carregar();
  const w = new ListWidget();
  w.backgroundColor = new Color('#0A0A0A');
  w.setPadding(14, 16, 12, 16);
  w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);

  if (!r) {
    texto(w, 'OrtoFlix Black', 14, '#E8192C', 'bold');
    w.addSpacer(6);
    texto(w, 'Sem dados. Abra o Scriptable e rode o script uma vez com internet.', 11, '#9CA3AF');
    return w;
  }

  const medio = config.widgetFamily === 'medium' || config.widgetFamily === 'large' || !config.runsInWidget;

  texto(w, '🖤 BLACK FRIDAY ORTOFLIX', 11, '#E8192C', 'bold');
  w.addSpacer(6);

  const linha = w.addStack();
  linha.layoutHorizontally();

  const esq = linha.addStack();
  esq.layoutVertically();
  texto(esq, String(r.hoje.total), 44, '#FFFFFF', 'bold');
  texto(esq, 'novas hoje', 11, '#9CA3AF');
  esq.addSpacer(4);
  texto(esq, `${r.campanha.total} na campanha`, 11, '#FFFFFF');

  if (medio) {
    linha.addSpacer();
    const dir = linha.addStack();
    dir.layoutVertically();
    const nomes = [['Mensal', 'mensal'], ['Semestral', 'semestral'], ['Anual', 'anual']];
    for (const [rot, k] of nomes) {
      const l = dir.addStack();
      l.layoutHorizontally();
      texto(l, `${rot}  `, 12, '#9CA3AF');
      texto(l, `${r.hoje[k]}`, 12, '#FFFFFF', 'bold');
      texto(l, ` / ${r.campanha[k]}`, 12, '#9CA3AF');
      dir.addSpacer(3);
    }
    texto(dir, 'hoje / campanha', 9, '#6B7280');
  }

  w.addSpacer();
  const hora = new Date(r.atualizado).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  texto(w, (r.offline ? 'offline · ' : '') + 'atualizado ' + hora, 9, '#6B7280');
  return w;
}

const widget = await montar();
if (config.runsInWidget) {
  Script.setWidget(widget);
} else {
  await widget.presentMedium();
}
Script.complete();
