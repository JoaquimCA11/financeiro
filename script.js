let gastoEditandoIndex = null;
let chartInstance = null;

const getFromStorage = (key, fallback) => JSON.parse(localStorage.getItem(key)) || fallback;
const setToStorage = (key, value) => localStorage.setItem(key, JSON.stringify(value));

function getMesAnoAtual() {
  const mes = document.getElementById("filtroMes").value || new Date().toISOString().split("-")[1];
  const ano = document.getElementById("filtroAno").value || new Date().toISOString().split("-")[0];
  return `${ano}-${mes}`;
}

function getConfiguracoesMensais() {
  return getFromStorage("configuracoesMensais", {});
}

function salvarSalario() {
  const salario = parseFloat(document.getElementById("salario").value);
  if (isNaN(salario) || salario <= 0) return alert("Digite um salário válido.");

  const mesAno = getMesAnoAtual();
  const configuracoes = getConfiguracoesMensais();
  configuracoes[mesAno] = configuracoes[mesAno] || { salario: 0, limites: {} };
  configuracoes[mesAno].salario = salario;

  setToStorage("configuracoesMensais", configuracoes);
  alert("Salário salvo para " + mesAno + "!");
  atualizarRelatorio();
}

function salvarLimites() {
  const mesAno = getMesAnoAtual();
  const categorias = getFromStorage("categorias", []);
  const configuracoes = getConfiguracoesMensais();
  configuracoes[mesAno] = configuracoes[mesAno] || { salario: 0, limites: {} };

  categorias.forEach((cat) => {
    const idSeguro = cat.replace(/\s+/g, "-").replace(/[^\w-]/g, "");
    const input = document.getElementById(`limite-${idSeguro}`);
    const valor = parseFloat(input?.value);
    if (!isNaN(valor) && valor >= 0) {
      configuracoes[mesAno].limites[cat] = valor;
    }
  });

  setToStorage("configuracoesMensais", configuracoes);
  alert("Limites salvos para " + mesAno + "!");
  atualizarComparativo();
}

function carregarConfiguracaoMesAtual() {
  const mesAno = getMesAnoAtual();
  const configuracoes = getConfiguracoesMensais();
  const config = configuracoes[mesAno];

  document.getElementById("salario").value = config?.salario || "";

  const categorias = getFromStorage("categorias", []);
  categorias.forEach((cat) => {
    const idSeguro = cat.replace(/\s+/g, "-").replace(/[^\w-]/g, "");
    const input = document.getElementById(`limite-${idSeguro}`);
    if (input) input.value = config?.limites?.[cat] ?? "";
  });

  atualizarComparativo();
  atualizarRelatorio();
}

function adicionarCategoria() {
  const nome = document.getElementById("novaCategoria").value.trim();
  if (!nome) return alert("Digite o nome da categoria.");

  const categorias = getFromStorage("categorias", []);
  if (categorias.includes(nome)) return alert("Categoria já existe.");

  categorias.push(nome);
  setToStorage("categorias", categorias);
  gerarCamposLimites();
  atualizarSelectCategoria();
  document.getElementById("novaCategoria").value = "";
}

function removerCategoria(cat) {
  if (!confirm(`Deseja realmente remover a categoria "${cat}"? Isso removerá também os gastos relacionados.`)) return;

  let categorias = getFromStorage("categorias", []);
  categorias = categorias.filter(c => c !== cat);
  setToStorage("categorias", categorias);

  const limites = getFromStorage("limites", {});
  delete limites[cat];
  setToStorage("limites", limites);

  let gastos = getFromStorage("gastos", []);
  gastos = gastos.filter(g => g.categoria !== cat);
  setToStorage("gastos", gastos);

  gerarCamposLimites();
  atualizarSelectCategoria();
  atualizarListaGastos();
  atualizarComparativo();
  atualizarRelatorio();
}

function adicionarGasto() {
  const data = document.getElementById("data").value;
  const descricao = document.getElementById("descricao").value.trim();
  const valor = parseFloat(document.getElementById("valor").value);
  const categoria = document.getElementById("categoria").value;

  if (!data || !descricao || isNaN(valor) || valor <= 0) {
    alert("Preencha todos os campos corretamente.");
    return;
  }

  const gastos = getFromStorage("gastos", []);
  gastos.push({ data, descricao, valor, categoria });
  setToStorage("gastos", gastos);

  limparFormularioGastos();
  atualizarListaGastos();
  atualizarComparativo();
  atualizarRelatorio();
}

function limparFormularioGastos() {
  ["data", "descricao", "valor"].forEach(id => (document.getElementById(id).value = ""));
  const select = document.getElementById("categoria");
  if (select.options.length > 0) select.selectedIndex = 0;
}

function atualizarListaGastos(lista = getFromStorage("gastos", [])) {
  const limites = getFromStorage("limites", {});
  const listaElement = document.getElementById("listaGastos");
  listaElement.innerHTML = "";

  lista.sort((a, b) => new Date(b.data) - new Date(a.data));

  lista.forEach((gasto, index) => {
    const li = document.createElement("li");
    li.className = `border-l-4 rounded p-2 flex justify-between items-center bg-gray-50 mb-2 ${
      gasto.valor > (limites[gasto.categoria] || 0) ? "border-red-500" : "border-green-500"
    }`;

    li.innerHTML = `
      <div>
        <strong>${gasto.categoria}</strong> - ${gasto.descricao} <br/>
        <small>${gasto.data}</small>
      </div>
      <div class="text-right flex items-center gap-3">
        <span>R$ ${gasto.valor.toFixed(2)}</span>
        <button onclick="editarGasto(${index})" title="Editar gasto" class="text-yellow-600 hover:text-yellow-800 font-bold">✎</button>
        <button onclick="removerGasto(${index})" title="Remover gasto" class="text-red-600 hover:text-red-800 font-bold">×</button>
      </div>
    `;
    listaElement.appendChild(li);
  });
}

function removerGasto(index) {
  const gastos = getFromStorage("gastos", []);
  gastos.splice(index, 1);
  setToStorage("gastos", gastos);
  atualizarListaGastos();
  atualizarComparativo();
  atualizarRelatorio();
}

function editarGasto(index) {
  const gastos = getFromStorage("gastos", []);
  if (!gastos[index]) return;
  gastoEditandoIndex = index;
  const { data, descricao, valor, categoria } = gastos[index];
  Object.assign(document.getElementById("data"), { value: data });
  Object.assign(document.getElementById("descricao"), { value: descricao });
  Object.assign(document.getElementById("valor"), { value: valor });
  Object.assign(document.getElementById("categoria"), { value: categoria });

  document.getElementById("btnAdicionar").classList.add("hidden");
  document.getElementById("btnSalvarEdicao").classList.remove("hidden");
  document.getElementById("btnCancelarEdicao").classList.remove("hidden");
}

function salvarEdicaoGasto() {
  if (gastoEditandoIndex === null) return;

  const data = document.getElementById("data").value;
  const descricao = document.getElementById("descricao").value.trim();
  const valor = parseFloat(document.getElementById("valor").value);
  const categoria = document.getElementById("categoria").value;

  if (!data || !descricao || isNaN(valor) || valor <= 0) {
    alert("Preencha todos os campos corretamente.");
    return;
  }

  const gastos = getFromStorage("gastos", []);
  gastos[gastoEditandoIndex] = { data, descricao, valor, categoria };
  setToStorage("gastos", gastos);

  gastoEditandoIndex = null;
  limparFormularioGastos();
  document.getElementById("btnAdicionar").classList.remove("hidden");
  document.getElementById("btnSalvarEdicao").classList.add("hidden");
  document.getElementById("btnCancelarEdicao").classList.add("hidden");

  atualizarListaGastos();
  atualizarComparativo();
  atualizarRelatorio();
}

function cancelarEdicao() {
  gastoEditandoIndex = null;
  limparFormularioGastos();
  document.getElementById("btnAdicionar").classList.remove("hidden");
  document.getElementById("btnSalvarEdicao").classList.add("hidden");
  document.getElementById("btnCancelarEdicao").classList.add("hidden");
}


function salvarLimites() {
  const categorias = JSON.parse(localStorage.getItem("categorias") || "[]");
  const limites = {};

  categorias.forEach((categoria) => {
    const idSeguro = categoria.replace(/\s+/g, "-").replace(/[^\w-]/g, "");
    const percentualInput = document.getElementById(`percentual-${idSeguro}`);

    if (!percentualInput) {
      console.warn(`Input não encontrado para: ${categoria}`);
      return;
    }

    const valor = parseFloat(percentualInput.value);
    if (!isNaN(valor)) {
      limites[categoria] = valor;
    }
  });

  localStorage.setItem("limites", JSON.stringify(limites));
  alert("Limites salvos com sucesso!");
  atualizarGraficoComparativo();
}

function atualizarComparativo(gastosFiltrados = null) {
  const gastos = gastosFiltrados || getFromStorage("gastos", []);
  const resumo = {};
  const mesAno = getMesAnoAtual();
  const limites = getConfiguracoesMensais()[mesAno]?.limites || {};
  const categorias = getFromStorage("categorias", []);

  gastos.forEach((g) => {
    if (!resumo[g.categoria]) resumo[g.categoria] = 0;
    resumo[g.categoria] += g.valor;
  });

  const ul = document.getElementById("comparativoGastos");
  ul.innerHTML = "";

  categorias.forEach((cat) => {
    const gastoTotal = resumo[cat] || 0;
    const limite = limites[cat] || 0;
    const dentro = gastoTotal <= limite;

    const icon = dentro
      ? `<svg width="16" height="16" fill="none" stroke="#16A34A" stroke-width="3"><circle cx="12" cy="12" r="10" fill="#A7F3D0"/><path d="M7 13l3 3 7-7" stroke="#16A34A" stroke-linecap="round"/></svg>`
      : `<svg width="16" height="16" fill="none" stroke="#DC2626" stroke-width="3"><circle cx="12" cy="12" r="10" fill="#FCA5A5"/><line x1="8" y1="8" x2="16" y2="16"/><line x1="16" y1="8" x2="8" y2="16"/></svg>`;

    ul.innerHTML += `
      <li class="mb-2 p-3 border rounded flex justify-between items-center">
        <div><strong>${cat}</strong>: Gastou R$ ${gastoTotal.toFixed(2)} / Limite R$ ${limite.toFixed(2)}</div>
        <div class="inline-flex items-center gap-1 ${dentro ? "text-green-800 bg-green-100" : "text-red-800 bg-red-100"} px-3 py-1 rounded-full font-semibold">
          ${icon}
          <span>${dentro ? "Dentro do limite" : "Limite ultrapassado"}</span>
        </div>
      </li>
    `;
  });

  gerarGrafico(resumo, limites);
}

function gerarGrafico(resumo, limites) {
  const ctx = document.getElementById("graficoGastos").getContext("2d");
  const categorias = Object.keys(limites);
  const gastosData = categorias.map((cat) => resumo[cat] || 0);
  const limitesData = categorias.map((cat) => limites[cat] || 0);

  if (chartInstance) {
    chartInstance.destroy();
  }

  chartInstance = new Chart(ctx, {
    type: "bar",
    data: {
      labels: categorias,
      datasets: [
        {
          label: "Gasto",
          data: gastosData,
          backgroundColor: "rgba(59, 130, 246, 0.7)", // azul
        },
        {
          label: "Limite",
          data: limitesData,
          backgroundColor: "rgba(234, 88, 12, 0.7)", // laranja
        },
      ],
    },
    options: {
      responsive: true,
      scales: {
        y: {
          beginAtZero: true,
          ticks: {
            callback: function (value) {
              return "R$ " + value;
            },
          },
        },
      },
    },
  });
}

function gerarCamposLimites() {
  const container = document.getElementById("limites");
  container.innerHTML = "";
  const categorias = getFromStorage("categorias", []);

  categorias.forEach((cat) => {
    const div = document.createElement("div");
    div.className = "grid grid-cols-1 md:grid-cols-3 gap-2 items-center";
    const idSeguro = cat.replace(/\s+/g, "-").replace(/[^\w-]/g, "");

    div.innerHTML = `
      <label for="limite-${idSeguro}" class="text-sm font-medium">${cat}</label>
      <input
        id="limite-${idSeguro}"
        type="number"
        min="0"
        step="0.01"
        placeholder="Limite fixo (R$)"
        class="limite-valor border rounded p-2"
      />
      <button onclick="removerCategoria('${cat}')" class="text-red-600 hover:text-red-800 font-bold">×</button>
    `;
    container.appendChild(div);
  });

  atualizarSelectCategoria();
  carregarConfiguracaoMesAtual();
}

function salvarLimites() {
  const categorias = JSON.parse(localStorage.getItem("categorias") || "[]");
  const limites = {};

  categorias.forEach((categoria) => {
    const idSeguro = categoria.replace(/\s+/g, "-").replace(/[^\w-]/g, "");
    const input = document.getElementById(`limite-${idSeguro}`);

    if (!input) {
      console.warn(`Input não encontrado para a categoria: ${categoria}`);
      return;
    }

    const valor = parseFloat(input.value);
    if (!isNaN(valor) && valor >= 0) {
      limites[categoria] = valor;
    }
  });

  localStorage.setItem("limites", JSON.stringify(limites));
  alert("Limites salvos com sucesso!");
  atualizarComparativo();
}

function atualizarComparativo(gastosFiltrados = null) {
  const limites = JSON.parse(localStorage.getItem("limites") || "{}");
  const gastos =
    gastosFiltrados || JSON.parse(localStorage.getItem("gastos") || "[]");
  const resumo = {};

  gastos.forEach((g) => {
    if (!resumo[g.categoria]) resumo[g.categoria] = 0;
    resumo[g.categoria] += g.valor;
  });

  const ul = document.getElementById("comparativoGastos");
  ul.innerHTML = "";
  const categorias = JSON.parse(localStorage.getItem("categorias") || "[]");

  categorias.forEach((cat) => {
    const gastoTotal = resumo[cat] || 0;
    const limite = limites[cat] || 0;
    const dentroDoLimite = gastoTotal <= limite;

    const iconSvg = dentroDoLimite
      ? `<svg width="16" height="16" fill="none" stroke="#16A34A" stroke-width="3" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="10" fill="#A7F3D0" />
          <path d="M7 13l3 3 7-7" stroke="#16A34A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
         </svg>`
      : `<svg width="16" height="16" fill="none" stroke="#DC2626" stroke-width="3" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="10" fill="#FCA5A5" />
          <line x1="8" y1="8" x2="16" y2="16" stroke="#DC2626" stroke-width="2" stroke-linecap="round"/>
          <line x1="16" y1="8" x2="8" y2="16" stroke="#DC2626" stroke-width="2" stroke-linecap="round"/>
         </svg>`;

    const badgeClass = dentroDoLimite
      ? "inline-flex items-center gap-1 px-3 py-1 text-green-800 bg-green-100 rounded-full font-semibold"
      : "inline-flex items-center gap-1 px-3 py-1 text-red-800 bg-red-100 rounded-full font-semibold";

    const textoStatus = dentroDoLimite
      ? "Dentro do limite"
      : "Limite ultrapassado";

    const li = document.createElement("li");
    li.className = "mb-2 p-3 border rounded flex justify-between items-center";

    li.innerHTML = `
      <div>
        <strong>${cat}</strong>: Gastou R$ ${gastoTotal.toFixed(
      2
    )} / Limite R$ ${limite.toFixed(2)}
      </div>
      <div class="${badgeClass}" role="status" aria-label="${textoStatus}">
        ${iconSvg}
        <span>${textoStatus}</span>
      </div>
    `;

    ul.appendChild(li);
  });

  gerarGrafico(resumo, limites);
}

function atualizarSelectCategoria() {
  const select = document.getElementById("categoria");
  const categorias = JSON.parse(localStorage.getItem("categorias") || "[]");

  select.innerHTML = "";
  categorias.forEach((cat) => {
    const option = document.createElement("option");
    option.value = cat;
    option.textContent = cat;
    select.appendChild(option);
  });
}

function atualizarRelatorio(gastosFiltrados = null) {
  const relatorio = document.getElementById("relatorioMensal");
  const todosGastos = getFromStorage("gastos", []);
  const gastos = gastosFiltrados || todosGastos;
  const mesAno = getMesAnoAtual();
  const config = getConfiguracoesMensais()[mesAno] || {};
  const salario = config.salario || 0;

  if (!salario) {
    relatorio.innerHTML = "<p>Salário não cadastrado para este mês.</p>";
    return;
  }

  const filtroMes = document.getElementById("filtroMes").value;
  const filtroAno = document.getElementById("filtroAno").value;

  let gastosFiltradosPorData = filtroMes || filtroAno
    ? gastos.filter((g) => {
        const [ano, mes] = g.data.split("-");
        return (!filtroMes || filtroMes === mes) && (!filtroAno || filtroAno === ano);
      })
    : gastos;

  const totalGasto = gastosFiltradosPorData.reduce((acc, g) => acc + g.valor, 0);
  const saldo = salario - totalGasto;

  let statusSaldo = saldo < 0
    ? `<span class="text-red-600 font-bold">Saldo negativo!</span>`
    : saldo < salario * 0.1
    ? `<span class="text-yellow-600 font-semibold">Saldo baixo</span>`
    : `<span class="text-green-600 font-semibold">Saldo saudável</span>`;

  relatorio.innerHTML = `
    <p><strong>Salário de ${mesAno}:</strong> R$ ${salario.toFixed(2)}</p>
    <p><strong>Total gasto:</strong> R$ ${totalGasto.toFixed(2)}</p>
    <p><strong>Saldo:</strong> R$ ${saldo.toFixed(2)} — ${statusSaldo}</p>
  `;
}


function aplicarFiltroData() {
  const mes = document.getElementById("filtroMes").value;
  const ano = document.getElementById("filtroAno").value;

  const todosGastos = JSON.parse(localStorage.getItem("gastos") || "[]");

  const gastosFiltrados = todosGastos.filter((g) => {
    const [anoGasto, mesGasto] = g.data.split("-");
    return (!mes || mes === mesGasto) && (!ano || ano === anoGasto);
  });

  atualizarListaGastos(gastosFiltrados);
  atualizarComparativo(gastosFiltrados); // passa os gastos filtrados
  atualizarRelatorio(gastosFiltrados); // passa os gastos filtrados
}

function limparFiltroData() {
  document.getElementById("filtroMes").value = "";
  document.getElementById("filtroAno").value = "";
  const todosGastos = JSON.parse(localStorage.getItem("gastos") || "[]");
  atualizarListaGastos(todosGastos);
  atualizarComparativo(todosGastos);
  atualizarRelatorio(todosGastos);
}

function mostrarAba(nome) {
  const abas = ["cadastro", "informacoes"];

  abas.forEach((aba) => {
    document
      .getElementById(`conteudo${capitalize(aba)}`)
      .classList.add("hidden");
    document
      .getElementById(`aba${capitalize(aba)}`)
      .classList.remove("bg-blue-600", "text-white");
    document
      .getElementById(`aba${capitalize(aba)}`)
      .classList.add("bg-gray-200", "text-gray-700");
  });

  document
    .getElementById(`conteudo${capitalize(nome)}`)
    .classList.remove("hidden");
  document
    .getElementById(`aba${capitalize(nome)}`)
    .classList.add("bg-blue-600", "text-white");
  document
    .getElementById(`aba${capitalize(nome)}`)
    .classList.remove("bg-gray-200", "text-gray-700");
}

function capitalize(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// Inicializa com a aba cadastro ativa
mostrarAba("cadastro");

// Inicialização
window.onload = () => {
  gerarCamposLimites();
  atualizarListaGastos();
  atualizarComparativo();
  atualizarRelatorio();

  // Mostrar salário se já salvo
  const salario = localStorage.getItem("salario");
  if (salario) {
    document.getElementById("salario").value = salario;
  }
};
