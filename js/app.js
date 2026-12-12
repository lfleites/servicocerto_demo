(function () {
  "use strict";

  var STORAGE_KEY = "servicocerto.demo.v2";
  var GARANTIA_PADRAO = "90 dias para serviços e peças, conforme o fabricante.";
  var TEXTO_CONTATO = "Olá, Luan. Vi a demonstração do Serviço Certo na Auto Center Silva e quero conversar sobre a implantação na minha empresa.";
  var TEMPLATE_PADRAO = [
    "Olá, {cliente_nome}! Aqui é da {empresa_nome}.",
    "",
    "Segue o orçamento {codigo_orcamento} do veículo {veiculo} (placa {placa}):",
    "",
    "{itens}",
    "",
    "Valor total: {valor_total}",
    "Garantia: {garantia}",
    "",
    "Código de aprovação: {codigo_aprovacao}",
    "Responda esta mensagem confirmando para aprovarmos o serviço.",
    "",
    "Qualquer dúvida, estou à disposição."
  ].join("\n");

  var STATUS_META = {
    rascunho: {
      rotulo: "Rascunho",
      icon: '<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>'
    },
    enviado: {
      rotulo: "Enviado",
      icon: '<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"/></svg>'
    },
    aprovado: {
      rotulo: "Aprovado",
      icon: '<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>'
    },
    em_execucao: {
      rotulo: "Em Execução",
      icon: '<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>'
    },
    concluido: {
      rotulo: "Concluído",
      icon: '<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/></svg>'
    }
  };

  var CATEGORIAS = {
    peca: "Peça",
    servico_automotivo: "Serviço automotivo",
    servicos_gerais: "Serviços Gerais / Outros"
  };

  var db;
  var filtroStatus = "";
  var orcamentoAberto = null;
  var orcamentoModalAlvo = null;
  var pendingAnexo = null;
  var focoAnterior = null;
  var carregando = false;
  var toastTimer = null;

  function $(id) {
    return document.getElementById(id);
  }

  function esc(valor) {
    return String(valor == null ? "" : valor)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function digits(valor) {
    return String(valor == null ? "" : valor).replace(/\D/g, "");
  }

  function normalizarBusca(valor) {
    return String(valor == null ? "" : valor)
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  }

  function chavePlaca(valor) {
    return String(valor == null ? "" : valor).toUpperCase().replace(/[^A-Z0-9]/g, "");
  }

  function normalizarPlaca(valor) {
    return chavePlaca(valor).slice(0, 7);
  }

  function parseMoney(valor) {
    if (typeof valor === "number") return Number.isFinite(valor) ? valor : 0;
    var texto = String(valor == null ? "" : valor).trim().replace(/\s/g, "").replace(/^R\$\s?/i, "");
    if (!texto) return 0;
    var temVirgula = texto.indexOf(",") >= 0;
    var temPonto = texto.indexOf(".") >= 0;
    if (temVirgula && temPonto) texto = texto.replace(/\./g, "").replace(",", ".");
    else if (temVirgula) texto = texto.replace(",", ".");
    else if (temPonto && /^\d{1,3}(\.\d{3})+$/.test(texto)) texto = texto.replace(/\./g, "");
    var numero = Number(texto);
    return Number.isFinite(numero) ? numero : 0;
  }

  function roundMoney(numero) {
    return Math.round((numero + Number.EPSILON) * 100) / 100;
  }

  function formatMoney(numero) {
    return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(roundMoney(numero || 0));
  }

  function formatMoneyInput(numero) {
    return roundMoney(numero || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function formatQty(numero) {
    return (Number(numero) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
  }

  function formatKm(valor) {
    var numero = Number(digits(valor));
    if (!numero) return "";
    return numero.toLocaleString("pt-BR") + " km";
  }

  function formatPhone(valor) {
    var d = digits(valor).slice(0, 11);
    if (d.length === 10) return d.replace(/(\d{2})(\d{4})(\d{4})/, "($1) $2-$3");
    if (d.length === 11) return d.replace(/(\d{2})(\d{5})(\d{4})/, "($1) $2-$3");
    return String(valor || "").trim();
  }

  function formatDate(iso) {
    var data = new Date(iso);
    if (Number.isNaN(data.getTime())) return "";
    return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(data);
  }

  function toDatetimeLocal(data) {
    var d = data instanceof Date ? data : new Date(data);
    var p = function (n) { return String(n).padStart(2, "0"); };
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + "T" + p(d.getHours()) + ":" + p(d.getMinutes());
  }

  function fromDatetimeLocal(valor) {
    if (!valor) return null;
    var data = new Date(valor);
    if (Number.isNaN(data.getTime())) return null;
    return data.toISOString();
  }

  function dataEm(diasAtras, hora, minuto) {
    var d = new Date();
    d.setDate(d.getDate() - diasAtras);
    d.setHours(hora, minuto, 0, 0);
    return d.toISOString();
  }

  function nextCode(lista, prefixo) {
    var maximo = 0;
    lista.forEach(function (item) {
      var numero = Number(String(item.codigo || "").replace(/\D/g, ""));
      if (Number.isFinite(numero)) maximo = Math.max(maximo, numero);
    });
    return prefixo + "-" + String(maximo + 1).padStart(4, "0");
  }

  function novoCodigoAprovacao() {
    var alfabeto = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    var usados = {};
    db.orcamentos.forEach(function (orc) { usados[orc.codigo_aprovacao] = true; });
    var codigo = "";
    do {
      codigo = "APROV-";
      for (var i = 0; i < 4; i += 1) codigo += alfabeto[Math.floor(Math.random() * alfabeto.length)];
    } while (usados[codigo]);
    return codigo;
  }

  function empresaPadrao() {
    return {
      nome: "Auto Center Silva",
      documento: "",
      telefone: "(11) 3456-7890",
      cidade: "São Paulo — SP",
      garantia: GARANTIA_PADRAO,
      nicho: "Oficina mecânica / Funilaria / Auto elétrica"
    };
  }

  function comprovanteExemplo(nome, linhas) {
    try {
      var canvas = document.createElement("canvas");
      canvas.width = 780;
      canvas.height = 420;
      var ctx = canvas.getContext("2d");
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#172536";
      ctx.fillRect(0, 0, canvas.width, 68);
      ctx.fillStyle = "#16a34a";
      ctx.fillRect(0, 68, canvas.width, 6);
      ctx.fillStyle = "#ffffff";
      ctx.font = "700 24px sans-serif";
      ctx.fillText("Comprovante de Aprovação (WhatsApp)", 28, 42);
      ctx.fillStyle = "#0f172a";
      ctx.font = "20px sans-serif";
      linhas.forEach(function (linha, indice) {
        ctx.fillText(String(linha), 28, 122 + indice * 40);
      });
      ctx.fillStyle = "#15803d";
      ctx.font = "bold 16px sans-serif";
      ctx.fillText("STATUS: APROVADO PELO CLIENTE", 28, 375);
      var dados = canvas.toDataURL("image/png");
      if (!dados || dados.length < 64) throw new Error("vazio");
      return { arquivo_nome: nome, arquivo_tipo: "image/png", arquivo_dados: dados };
    } catch (erro) {
      var svg = "<svg xmlns='http://www.w3.org/2000/svg' width='780' height='420'>"
        + "<rect width='100%' height='100%' fill='#f8fafc'/>"
        + "<rect width='100%' height='68' fill='#172536'/>"
        + "<text x='28' y='42' fill='white' font-size='24' font-family='sans-serif'>Comprovante de Aprovação</text>"
        + linhas.map(function (linha, indice) {
          return "<text x='28' y='" + (122 + indice * 40) + "' fill='#0f172a' font-size='20' font-family='sans-serif'>" + esc(linha) + "</text>";
        }).join("")
        + "</svg>";
      return {
        arquivo_nome: String(nome || "comprovante").replace(/\.png$/, ".svg"),
        arquivo_tipo: "image/svg+xml",
        arquivo_dados: "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg)
      };
    }
  }

  function item(descricao, categoria, quantidade, valor) {
    return { descricao: descricao, categoria: categoria, quantidade: quantidade, valor_unitario: valor };
  }

  function defaultDb() {
    var clientes = [
      { codigo: "CLI-0042", nome: "Carlos Eduardo", telefone: "(11) 98812-3344", endereco: "Rua das Acácias, 120 — Vila Mariana" },
      { codigo: "CLI-0032", nome: "Mariane Souza", telefone: "(11) 99701-8750", endereco: "Av. do Estado, 450 — Ipiranga" },
      { codigo: "CLI-0045", nome: "João Pereira", telefone: "(11) 98120-7766", endereco: "Rua Silva Bueno, 300 — Ipiranga" },
      { codigo: "CLI-0046", nome: "Ana Paula Lima", telefone: "(11) 99654-1100", endereco: "Rua do Grito, 88 — Ipiranga" },
      { codigo: "CLI-0047", nome: "Pedro Almeida", telefone: "(11) 97320-4488", endereco: "" }
    ];

    var orcamentos = [
      {
        codigo: "ORC-1095",
        cliente_codigo: "CLI-0042",
        status: "aprovado",
        placa: "ABC1D23",
        marca: "Honda",
        modelo: "Civic 2.0",
        ano: "2019",
        quilometragem: "78450",
        relato: "Barulho na suspensão dianteira ao passar em lombadas.",
        garantia: "90 dias para serviços e peças, conforme o fabricante.",
        itens: [
          item("Amortecedor dianteiro (par)", "peca", 1, 1180),
          item("Kit batente e coifa", "peca", 1, 240),
          item("Mão de obra troca de amortecedores", "servico_automotivo", 1, 420)
        ],
        codigo_aprovacao: "APROV-4201",
        aprovacao: Object.assign(comprovanteExemplo("print-aprovacao-carlos.png", [
          "Cliente: Carlos Eduardo (CLI-0042)",
          "Orçamento ORC-1095 · Honda Civic 2019 · Placa ABC1D23",
          "Valor aprovado: R$ 1.840,00",
          "Código informado: APROV-4201"
        ]), {
          data_hora: dataEm(1, 14, 25),
          observacao: "Cliente enviou print confirmando pelo WhatsApp."
        }),
        criado_em: dataEm(2, 9, 10),
        atualizado_em: dataEm(1, 14, 25)
      },
      {
        codigo: "ORC-1094",
        cliente_codigo: "CLI-0032",
        status: "em_execucao",
        placa: "XYZ9B87",
        marca: "Volkswagen",
        modelo: "Gol 1.6",
        ano: "2018",
        quilometragem: "78450",
        relato: "Pedal de freio baixo e chiado nas pastilhas dianteiras.",
        garantia: "90 dias para serviços e peças, conforme o fabricante.",
        itens: [
          item("Pastilha de freio dianteira", "peca", 1, 220),
          item("Revisão de freios e sangria", "servico_automotivo", 1, 320),
          item("Leva e traz do veículo", "servicos_gerais", 1, 80)
        ],
        codigo_aprovacao: "APROV-3918",
        aprovacao: Object.assign(comprovanteExemplo("print-aprovacao-mariane.png", [
          "Cliente: Mariane Souza (CLI-0032)",
          "Orçamento ORC-1094 · VW Gol 2018 · Placa XYZ9B87",
          "Valor aprovado: R$ 620,00",
          "Código informado: APROV-3918"
        ]), {
          data_hora: dataEm(2, 10, 15),
          observacao: "Aprovado no balcão com confirmação no WhatsApp."
        }),
        criado_em: dataEm(3, 11, 0),
        atualizado_em: dataEm(1, 9, 40)
      },
      {
        codigo: "ORC-1093",
        cliente_codigo: "CLI-0045",
        status: "enviado",
        placa: "DEF4E56",
        marca: "Chevrolet",
        modelo: "Onix 1.0",
        ano: "2021",
        quilometragem: "41200",
        relato: "Revisão programada dos 40.000 km + higienização interna.",
        garantia: GARANTIA_PADRAO,
        itens: [
          item("Revisão dos 40.000 km", "servico_automotivo", 1, 380),
          item("Kit filtros + óleo 5W30", "peca", 1, 390),
          item("Lavagem completa (Serviços Gerais)", "servicos_gerais", 1, 90)
        ],
        codigo_aprovacao: "APROV-7104",
        aprovacao: null,
        criado_em: dataEm(1, 15, 30),
        atualizado_em: dataEm(1, 16, 10)
      },
      {
        codigo: "ORC-1092",
        cliente_codigo: "CLI-0046",
        status: "concluido",
        placa: "QRM2A45",
        marca: "Fiat",
        modelo: "Strada 1.3",
        ano: "2020",
        quilometragem: "53000",
        relato: "Troca de óleo, filtro e alinhamento.",
        garantia: "90 dias ou 5.000 km para o serviço.",
        itens: [
          item("Troca de óleo e filtros", "servico_automotivo", 1, 260),
          item("Alinhamento e balanceamento", "servico_automotivo", 1, 160),
          item("Filtro de óleo original", "peca", 1, 45)
        ],
        codigo_aprovacao: "APROV-8D40",
        aprovacao: Object.assign(comprovanteExemplo("print-aprovacao-ana.png", [
          "Cliente: Ana Paula Lima (CLI-0046)",
          "Orçamento ORC-1092 · Fiat Strada 2020 · Placa QRM2A45",
          "Valor aprovado: R$ 465,00",
          "Código informado: APROV-8D40"
        ]), {
          data_hora: dataEm(6, 9, 15),
          observacao: "Aprovado e entregue no mesmo dia."
        }),
        criado_em: dataEm(7, 8, 40),
        atualizado_em: dataEm(5, 17, 5)
      },
      {
        codigo: "ORC-1091",
        cliente_codigo: "CLI-0047",
        status: "rascunho",
        placa: "RST3B67",
        marca: "Fiat",
        modelo: "Uno 1.0",
        ano: "2014",
        quilometragem: "148200",
        relato: "Falha elétrica no farol e busca do veículo na residência.",
        garantia: GARANTIA_PADRAO,
        itens: [
          item("Par de lâmpadas H4", "peca", 2, 35),
          item("Diagnóstico auto elétrica", "servico_automotivo", 1, 120),
          item("Guincho / busca no bairro", "servicos_gerais", 1, 150)
        ],
        codigo_aprovacao: "APROV-5510",
        aprovacao: null,
        criado_em: dataEm(0, 8, 50),
        atualizado_em: dataEm(0, 8, 50)
      }
    ];

    return {
      versao: 2,
      empresa: empresaPadrao(),
      clientes: clientes,
      orcamentos: orcamentos,
      template: TEMPLATE_PADRAO
    };
  }

  function carregar() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var data = JSON.parse(raw);
        if (data && Array.isArray(data.clientes) && Array.isArray(data.orcamentos)) {
          if (!data.empresa) data.empresa = empresaPadrao();
          if (!data.template) data.template = TEMPLATE_PADRAO;
          return data;
        }
      }
    } catch (erro) {
      /* fallback */
    }
    var novo = defaultDb();
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(novo)); } catch (erro) { /* em memória */ }
    return novo;
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
      return true;
    } catch (erro) {
      toast("Não foi possível salvar no navegador. O anexo pode estar muito grande.");
      return false;
    }
  }

  function toast(mensagem) {
    var el = $("toast");
    el.textContent = mensagem;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 4200);
  }

  function atualizarCabecalhoEmpresa() {
    var nome = (db.empresa && db.empresa.nome) || "Auto Center Silva";
    $("header-empresa-nome").textContent = nome;
    $("footer-empresa-info").textContent = nome + " · Sistema de Gestão de Serviços";
  }

  function clienteDe(orc) {
    return db.clientes.find(function (cliente) { return cliente.codigo === orc.cliente_codigo; }) || null;
  }

  function totalDe(itens) {
    return (itens || []).reduce(function (soma, atual) {
      return roundMoney(soma + roundMoney((Number(atual.quantidade) || 0) * (Number(atual.valor_unitario) || 0)));
    }, 0);
  }

  function rotuloVeiculo(orc) {
    return [orc.marca, orc.modelo, orc.ano].map(function (parte) {
      return String(parte || "").trim();
    }).filter(Boolean).join(" ");
  }

  function resumoItens(itens) {
    if (!itens || !itens.length) return "Sem itens";
    var primeiro = itens[0].descricao || "Item";
    if (itens.length === 1) return primeiro;
    return primeiro + " (+" + (itens.length - 1) + ")";
  }

  function textoItens(itens) {
    if (!itens || !itens.length) return "Nenhum item lançado.";
    return itens.map(function (atual) {
      var sub = roundMoney((Number(atual.quantidade) || 0) * (Number(atual.valor_unitario) || 0));
      var origem = CATEGORIAS[atual.categoria] || CATEGORIAS.servicos_gerais;
      return "• " + atual.descricao + " (" + origem + ") — " + formatQty(atual.quantidade) + " × " + formatMoney(atual.valor_unitario) + " = " + formatMoney(sub);
    }).join("\n");
  }

  function aplicarVariaveis(texto, contexto) {
    return String(texto || "").replace(/\{(cliente_nome|codigo_orcamento|veiculo|placa|itens|valor_total|garantia|codigo_aprovacao|empresa_nome)\}/g, function (_, chave) {
      return contexto[chave] == null ? "" : contexto[chave];
    });
  }

  function contextoMensagem(orc) {
    var cliente = clienteDe(orc);
    return {
      cliente_nome: cliente ? cliente.nome : "",
      codigo_orcamento: orc.codigo,
      veiculo: rotuloVeiculo(orc) || "não informado",
      placa: orc.placa || "não informada",
      itens: textoItens(orc.itens),
      valor_total: formatMoney(totalDe(orc.itens)),
      garantia: orc.garantia || (db.empresa && db.empresa.garantia) || "conforme combinado",
      codigo_aprovacao: orc.codigo_aprovacao || "",
      empresa_nome: (db.empresa && db.empresa.nome) || "Auto Center Silva"
    };
  }

  function mensagemDo(orc) {
    return aplicarVariaveis(db.template || TEMPLATE_PADRAO, contextoMensagem(orc));
  }

  function combina(orc, busca) {
    var q = String(busca || "").trim();
    if (!q) return true;
    var cliente = clienteDe(orc);
    var texto = normalizarBusca([
      cliente && cliente.nome,
      cliente && cliente.telefone,
      cliente && cliente.codigo,
      orc.codigo,
      orc.placa,
      orc.marca,
      orc.modelo,
      orc.relato
    ].join(" "));
    var qPlaca = chavePlaca(q);
    var qDig = digits(q);
    if (texto.indexOf(normalizarBusca(q)) >= 0) return true;
    if (qPlaca.length >= 2 && chavePlaca(orc.placa).indexOf(qPlaca) >= 0) return true;
    if (qDig.length >= 3 && cliente && digits(cliente.telefone).indexOf(qDig) >= 0) return true;
    return false;
  }

  function limparErros() {
    document.querySelectorAll("[data-erro]").forEach(function (el) {
      el.hidden = true;
      el.textContent = "";
    });
    document.querySelectorAll("[aria-invalid]").forEach(function (el) {
      el.removeAttribute("aria-invalid");
    });
  }

  function mostrarErros(erros) {
    erros.forEach(function (erro) {
      var el = $(erro.id);
      if (!el) return;
      el.hidden = false;
      el.textContent = erro.msg;
      if (erro.campo) {
        var campo = $(erro.campo);
        if (campo) campo.setAttribute("aria-invalid", "true");
      }
    });
    if (!erros.length) return;
    toast(erros[0].msg);
    var foco = erros[0].campo ? $(erros[0].campo) : null;
    if (foco && !foco.disabled) foco.focus();
  }

  function validar(nivel) {
    limparErros();
    var erros = [];
    var nome = $("cliente_nome").value.trim();
    var fone = digits($("cliente_telefone").value);
    if (!nome) erros.push({ id: "erro-cliente", campo: "cliente_nome", msg: "Informe o nome do cliente." });
    if (fone.length < 10 || fone.length > 11) erros.push({ id: "erro-telefone", campo: "cliente_telefone", msg: "Informe o telefone com DDD (10 ou 11 dígitos)." });
    var ano = $("ano").value.trim();
    if (ano && !/^\d{4}$/.test(ano)) erros.push({ id: "erro-ano", campo: "ano", msg: "Ano com 4 dígitos." });

    if (nivel === "enviar") {
      if (!normalizarPlaca($("placa").value)) erros.push({ id: "erro-placa", campo: "placa", msg: "Informe a placa do veículo para enviar ou aprovar." });
      var itens = lerItens();
      if (!itens.length) erros.push({ id: "erro-itens", campo: "btn-adicionar-item", msg: "Inclua pelo menos um item no orçamento." });
      else if (itens.some(function (atual) { return !atual.descricao || atual.descricao === "Item sem descrição"; })) {
        erros.push({ id: "erro-itens", campo: "btn-adicionar-item", msg: "Todo item precisa ter descrição." });
      }
    }

    if (erros.length) {
      mostrarErros(erros);
      return false;
    }
    return true;
  }

  function lerQuantidade(valor) {
    if (!String(valor || "").trim()) return 1;
    return roundMoney(Math.max(0, parseMoney(valor)));
  }

  function lerItens() {
    var itens = [];
    document.querySelectorAll("#lista-itens [data-item]").forEach(function (row) {
      var descricao = row.querySelector("[name=item_descricao]").value.trim();
      var categoria = row.querySelector("[name=item_categoria]").value;
      var quantidade = lerQuantidade(row.querySelector("[name=item_quantidade]").value);
      var valor = parseMoney(row.querySelector("[name=item_valor_unitario]").value);
      if (!descricao && !valor) return;
      itens.push({
        descricao: descricao || "Item sem descrição",
        categoria: CATEGORIAS[categoria] ? categoria : "servicos_gerais",
        quantidade: quantidade,
        valor_unitario: roundMoney(Math.max(0, valor))
      });
    });
    return itens;
  }

  function recalc() {
    var total = 0;
    var quantidade = 0;
    document.querySelectorAll("#lista-itens [data-item]").forEach(function (row) {
      var descricao = row.querySelector("[name=item_descricao]").value.trim();
      var qtd = lerQuantidade(row.querySelector("[name=item_quantidade]").value);
      var valor = parseMoney(row.querySelector("[name=item_valor_unitario]").value);
      var sub = roundMoney(qtd * Math.max(0, valor));
      row.querySelector("[data-subtotal]").textContent = formatMoney(sub);
      if (descricao || valor) {
        total = roundMoney(total + sub);
        quantidade += 1;
      }
    });
    $("valor_total").textContent = formatMoney(total);
    $("resumo-contagem").textContent = quantidade === 1 ? "1 item" : quantidade + " itens";
    return total;
  }

  function atualizarOrigem(row) {
    if (!row) return;
    var categoria = row.querySelector("[name=item_categoria]").value;
    row.dataset.origem = categoria;
    var nota = row.querySelector(".origem-nota");
    if (nota) nota.hidden = categoria !== "servicos_gerais";
  }

  function novaLinha(dados) {
    var node = $("tpl-item").content.firstElementChild.cloneNode(true);
    node.querySelector("[name=item_descricao]").value = dados && dados.descricao ? dados.descricao : "";
    var selectCategoria = node.querySelector("[name=item_categoria]");
    selectCategoria.value = dados && CATEGORIAS[dados.categoria] ? dados.categoria : "servico_automotivo";
    node.querySelector("[name=item_quantidade]").value = dados && dados.quantidade != null ? formatQty(dados.quantidade) : "1";
    node.querySelector("[name=item_valor_unitario]").value = dados && dados.valor_unitario ? formatMoneyInput(dados.valor_unitario) : "";
    atualizarOrigem(node);
    return node;
  }

  function limparItens() {
    $("lista-itens").replaceChildren();
  }

  function preencherSelectClientes(selecionado) {
    var select = $("cliente_codigo");
    var atual = selecionado == null ? select.value : selecionado;
    var opcoes = ['<option value="">+ Cadastrar novo cliente</option>'];
    db.clientes.slice().sort(function (a, b) {
      return a.nome.localeCompare(b.nome, "pt-BR");
    }).forEach(function (cliente) {
      opcoes.push('<option value="' + esc(cliente.codigo) + '">' + esc(cliente.codigo) + " · " + esc(cliente.nome) + " · " + esc(cliente.telefone) + "</option>");
    });
    select.innerHTML = opcoes.join("");
    select.value = atual || "";
  }

  function mostrarCodigoCliente(codigo, novo) {
    $("cliente_codigo_view").textContent = codigo;
    $("cliente_codigo_nota").textContent = novo ? "· será gerado ao salvar" : "· cliente cadastrado";
  }

  function onClienteChange() {
    var codigo = $("cliente_codigo").value;
    if (!codigo) {
      $("cliente_nome").value = "";
      $("cliente_telefone").value = "";
      $("cliente_endereco").value = "";
      mostrarCodigoCliente(nextCode(db.clientes, "CLI"), true);
      return;
    }
    var cliente = db.clientes.find(function (itemCliente) { return itemCliente.codigo === codigo; });
    if (!cliente) return;
    $("cliente_nome").value = cliente.nome;
    $("cliente_telefone").value = cliente.telefone;
    $("cliente_endereco").value = cliente.endereco || "";
    mostrarCodigoCliente(cliente.codigo, false);
  }

  function resolverCliente() {
    var nome = $("cliente_nome").value.trim();
    var telefone = formatPhone($("cliente_telefone").value);
    var endereco = $("cliente_endereco").value.trim();
    var fone = digits(telefone);
    var selecionado = $("cliente_codigo").value;
    var dono = db.clientes.find(function (cliente) { return digits(cliente.telefone) === fone; });

    if (!selecionado) {
      if (dono) {
        return { erro: "Este telefone já pertence a " + dono.codigo + " · " + dono.nome + ". Selecione esse cliente na lista." };
      }
      var codigo = nextCode(db.clientes, "CLI");
      db.clientes.push({ codigo: codigo, nome: nome, telefone: telefone, endereco: endereco });
      return { codigo: codigo };
    }

    if (dono && dono.codigo !== selecionado) {
      return { erro: "Este telefone já está em uso por " + dono.codigo + " · " + dono.nome + "." };
    }
    var cliente = db.clientes.find(function (itemCliente) { return itemCliente.codigo === selecionado; });
    if (!cliente) return { erro: "Cliente não encontrado." };
    cliente.nome = nome;
    cliente.telefone = telefone;
    cliente.endereco = endereco;
    return { codigo: selecionado };
  }

  function montarRegistro(base, clienteCodigo) {
    return {
      codigo: base && base.codigo ? base.codigo : nextCode(db.orcamentos, "ORC"),
      cliente_codigo: clienteCodigo,
      status: base && base.status ? base.status : "rascunho",
      placa: normalizarPlaca($("placa").value),
      marca: $("marca").value.trim(),
      modelo: $("modelo").value.trim(),
      ano: $("ano").value.trim(),
      quilometragem: digits($("quilometragem").value).slice(0, 7),
      relato: $("relato").value.trim(),
      garantia: $("garantia").value.trim(),
      itens: lerItens(),
      codigo_aprovacao: base && base.codigo_aprovacao ? base.codigo_aprovacao : novoCodigoAprovacao(),
      aprovacao: base && base.aprovacao ? base.aprovacao : null,
      criado_em: base && base.criado_em ? base.criado_em : new Date().toISOString(),
      atualizado_em: new Date().toISOString()
    };
  }

  function aplicarTrava(travado) {
    $("form-orcamento").dataset.travado = travado ? "1" : "0";
    $("form-orcamento").querySelectorAll("input, select, textarea").forEach(function (el) {
      el.disabled = travado;
    });
    $("btn-adicionar-item").disabled = travado;
    $("btn-adicionar-item").hidden = travado;
    $("btn-adicionar-geral").disabled = travado;
    $("btn-adicionar-geral").hidden = travado;
    $("form-orcamento").querySelectorAll("[data-action=remover-item]").forEach(function (btn) {
      btn.disabled = travado;
      btn.hidden = travado;
    });
  }

  function atualizarChrome(orc) {
    var status = orc && orc.status ? orc.status : "rascunho";
    var travado = Boolean(orc && orc.aprovacao);
    $("titulo-orcamento").textContent = orc ? orc.codigo : "Novo Orçamento";
    var badge = $("badge-status");
    badge.className = "chip chip-" + status;
    badge.textContent = STATUS_META[status] ? STATUS_META[status].rotulo : status;
    document.title = (orc ? orc.codigo + " · " : "Novo Orçamento · ") + "Serviço Certo";

    $("aviso-travado").hidden = !travado;
    if (travado) {
      $("aviso-travado").textContent = "Valores travados após aprovação do cliente em " + formatDate(orc.aprovacao.data_hora) + ".";
    }
    $("aviso-enviado").hidden = status !== "enviado";
    $("nota-concluido").hidden = status !== "concluido";

    $("btn-salvar").hidden = travado;
    $("btn-salvar").textContent = !orc || status === "rascunho" ? "Salvar Rascunho" : "Salvar Alterações";
    $("btn-enviar").hidden = travado || status !== "rascunho";
    $("btn-aprovar").hidden = travado;
    $("btn-excluir").hidden = !orc || travado || status !== "rascunho";
    $("btn-excluir").dataset.confirmar = "0";
    $("btn-excluir").textContent = "Excluir Rascunho";
    $("btn-execucao").hidden = !(travado && status === "aprovado");
    $("btn-concluir").hidden = !(travado && status === "em_execucao");
    $("btn-whatsapp").hidden = false;

    var linha = $("linha-codigo-aprovacao");
    linha.hidden = false;
    linha.textContent = orc && orc.codigo_aprovacao
      ? "Código de aprovação: " + orc.codigo_aprovacao
      : "O código de aprovação será gerado ao salvar.";

    var bloco = $("bloco-comprovante");
    if (!orc || !orc.aprovacao) {
      bloco.hidden = true;
    } else {
      bloco.hidden = false;
      $("comprovante-meta").textContent = "Aprovado em " + formatDate(orc.aprovacao.data_hora) + " · " + (orc.codigo_aprovacao || "");
      $("comprovante-obs").textContent = orc.aprovacao.observacao ? "Obs.: " + orc.aprovacao.observacao : "";
      var img = $("comprovante-img");
      var arquivo = $("comprovante-arquivo");
      var baixar = $("comprovante-baixar");
      var nome = orc.aprovacao.arquivo_nome || "comprovante";
      arquivo.textContent = "Arquivo anexado: " + nome;
      baixar.href = orc.aprovacao.arquivo_dados;
      baixar.download = nomeSeguro(nome);
      if (String(orc.aprovacao.arquivo_tipo || "").indexOf("image/") === 0) {
        img.hidden = false;
        img.src = orc.aprovacao.arquivo_dados;
      } else {
        img.hidden = true;
        img.removeAttribute("src");
      }
    }

    aplicarTrava(travado);
  }

  function nomeSeguro(nome) {
    var limpo = String(nome || "comprovante").replace(/[^\w.\- ()]+/g, "_").slice(0, 80);
    return limpo || "comprovante";
  }

  function preencherFormulario(orc) {
    aplicarTrava(false);
    carregando = true;
    limparErros();
    preencherSelectClientes(orc.cliente_codigo);
    var cliente = clienteDe(orc);
    $("cliente_nome").value = cliente ? cliente.nome : "";
    $("cliente_telefone").value = cliente ? cliente.telefone : "";
    $("cliente_endereco").value = cliente && cliente.endereco ? cliente.endereco : "";
    mostrarCodigoCliente(orc.cliente_codigo, false);
    $("placa").value = orc.placa || "";
    $("marca").value = orc.marca || "";
    $("modelo").value = orc.modelo || "";
    $("ano").value = orc.ano || "";
    $("quilometragem").value = orc.quilometragem || "";
    $("relato").value = orc.relato || "";
    $("garantia").value = orc.garantia || "";
    limparItens();
    (orc.itens || []).forEach(function (atual) {
      $("lista-itens").appendChild(novaLinha(atual));
    });
    if (!(orc.itens || []).length) $("lista-itens").appendChild(novaLinha(null));
    carregando = false;
    orcamentoAberto = orc.codigo;
    recalc();
    atualizarChrome(orc);
  }

  function limparFormulario(clientePreSelecionado) {
    aplicarTrava(false);
    carregando = true;
    limparErros();
    orcamentoAberto = null;
    preencherSelectClientes(clientePreSelecionado || "");
    if (clientePreSelecionado) {
      onClienteChange();
    } else {
      $("cliente_nome").value = "";
      $("cliente_telefone").value = "";
      $("cliente_endereco").value = "";
      mostrarCodigoCliente(nextCode(db.clientes, "CLI"), true);
    }
    ["placa", "marca", "modelo", "ano", "quilometragem", "relato"].forEach(function (id) {
      $(id).value = "";
    });
    $("garantia").value = (db.empresa && db.empresa.garantia) || GARANTIA_PADRAO;
    limparItens();
    $("lista-itens").appendChild(novaLinha(null));
    carregando = false;
    recalc();
    atualizarChrome(null);
  }

  function salvar(opcoes) {
    opcoes = opcoes || {};
    var base = orcamentoAberto ? db.orcamentos.find(function (orc) { return orc.codigo === orcamentoAberto; }) : null;
    if (base && base.aprovacao) {
      toast("Os valores estão travados após aprovação.");
      return null;
    }
    if (!validar(opcoes.nivel || "rascunho")) return null;

    var backup = JSON.stringify(db);
    var cliente = resolverCliente();
    if (cliente.erro) {
      $("erro-cliente").hidden = false;
      $("erro-cliente").textContent = cliente.erro;
      toast(cliente.erro);
      return null;
    }

    var registro = montarRegistro(base, cliente.codigo);
    if (opcoes.status) registro.status = opcoes.status;
    var idx = db.orcamentos.findIndex(function (orc) { return orc.codigo === registro.codigo; });
    if (idx >= 0) db.orcamentos[idx] = registro;
    else db.orcamentos.push(registro);

    if (!save()) {
      db = JSON.parse(backup);
      return null;
    }

    orcamentoAberto = registro.codigo;
    if (location.hash !== "#orcamento/" + registro.codigo) {
      history.replaceState(null, "", "#orcamento/" + registro.codigo);
    }
    preencherFormulario(registro);
    if (!opcoes.silencioso) {
      toast(opcoes.status === "enviado" ? "Orçamento marcado como enviado." : "Orçamento " + registro.codigo + " salvo.");
    }
    return registro;
  }

  function renderPainel() {
    document.title = "Orçamentos · " + ((db.empresa && db.empresa.nome) || "Serviço Certo");
    var cards = $("cards-status");
    cards.replaceChildren();

    Object.keys(STATUS_META).forEach(function (chave) {
      var lista = db.orcamentos.filter(function (orc) { return orc.status === chave; });
      var soma = lista.reduce(function (acc, orc) { return acc + totalDe(orc.itens); }, 0);
      var meta = STATUS_META[chave];
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "status-card" + (filtroStatus === chave ? " ativo" : "");
      btn.dataset.action = "filtrar-status";
      btn.dataset.status = chave;
      btn.setAttribute("aria-pressed", filtroStatus === chave ? "true" : "false");
      btn.innerHTML = '<span class="status-icon icon-' + chave + '">' + meta.icon + "</span>"
        + '<span class="min-w-0 flex-1">'
        + '<span class="block text-xs font-medium text-slate-500 truncate">' + esc(meta.rotulo) + "</span>"
        + '<strong class="dinheiro block text-xl font-bold text-slate-900 leading-tight">' + lista.length + "</strong>"
        + '<span class="dinheiro block text-[11px] text-slate-400">' + esc(formatMoney(soma)) + "</span>"
        + "</span>";
      cards.appendChild(btn);
    });

    $("filtro-select").value = filtroStatus;
    var busca = $("busca").value;
    $("btn-limpar-filtro").hidden = !filtroStatus && !busca.trim();

    var visiveis = db.orcamentos.slice().filter(function (orc) {
      if (filtroStatus && orc.status !== filtroStatus) return false;
      return combina(orc, busca);
    }).sort(function (a, b) {
      return new Date(b.atualizado_em) - new Date(a.atualizado_em);
    });

    var totalVisivel = visiveis.reduce(function (acc, orc) { return acc + totalDe(orc.itens); }, 0);
    var rotulo = visiveis.length + (visiveis.length === 1 ? " orçamento" : " orçamentos");
    if (filtroStatus || busca.trim()) rotulo += " no filtro";
    $("contagem-lista").textContent = rotulo + " · Total exibido: " + formatMoney(totalVisivel);

    var tbody = $("tabela-orcamentos-body");
    var mobile = $("lista-orcamentos-mobile");
    var vazia = $("lista-orcamentos-vazia");
    tbody.replaceChildren();
    mobile.replaceChildren();

    if (!visiveis.length) {
      vazia.hidden = false;
      vazia.textContent = busca.trim() || filtroStatus
        ? "Nenhum orçamento encontrado para esse filtro."
        : "Nenhum orçamento cadastrado ainda. Clique em + Novo Orçamento.";
      return;
    }
    vazia.hidden = true;

    visiveis.forEach(function (orc) {
      var cliente = clienteDe(orc);
      var veiculo = rotuloVeiculo(orc) || "Veículo não informado";
      var km = formatKm(orc.quilometragem) || "—";
      var total = formatMoney(totalDe(orc.itens));
      var temServicosGerais = (orc.itens || []).some(function (i) { return i.categoria === "servicos_gerais"; });
      var statusRotulo = STATUS_META[orc.status] ? STATUS_META[orc.status].rotulo : orc.status;

      var tr = document.createElement("tr");
      tr.dataset.openOrc = orc.codigo;
      tr.innerHTML = ''
        + '<td class="whitespace-nowrap"><span class="font-bold text-slate-900 block">' + esc(orc.codigo) + '</span>'
        + '<span class="text-[11px] text-slate-400">' + esc(cliente ? cliente.codigo : "") + "</span></td>"
        + '<td class="font-medium text-slate-800">' + esc(cliente ? cliente.nome : "Cliente removido") + "</td>"
        + '<td class="text-slate-600 whitespace-nowrap">' + esc(cliente ? cliente.telefone : "—") + "</td>"
        + '<td><span class="text-slate-800 block">' + esc(veiculo) + "</span>"
        + (orc.placa ? '<span class="inline-block mt-0.5 font-mono text-[11px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">' + esc(orc.placa) + "</span>" : "") + "</td>"
        + '<td class="text-slate-600 whitespace-nowrap">' + esc(km) + "</td>"
        + '<td class="max-w-[220px]"><span class="clamp-1 text-slate-700">' + esc(resumoItens(orc.itens)) + "</span>"
        + (temServicosGerais ? '<span class="inline-block text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-1.5 py-0.2 mt-0.5">+ Serviços Gerais</span>' : "") + "</td>"
        + '<td class="dinheiro font-bold text-slate-900 whitespace-nowrap">' + esc(total) + "</td>"
        + '<td><span class="chip chip-' + esc(orc.status) + '">' + esc(statusRotulo) + "</span></td>"
        + '<td class="text-right whitespace-nowrap">'
        + '<div class="inline-flex items-center gap-1" data-stop-row>'
        + '<button type="button" class="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50 border-0 bg-transparent cursor-pointer" title="Prévia WhatsApp" data-action="quick-whatsapp" data-codigo="' + esc(orc.codigo) + '">'
        + '<svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M12.031 2c-5.516 0-9.969 4.453-9.969 9.969 0 1.766.469 3.484 1.344 5l-1.406 5.156 5.281-1.375c1.469.797 3.109 1.219 4.75 1.219 5.516 0 9.969-4.453 9.969-9.969S17.547 2 12.031 2z"/></svg>'
        + "</button>"
        + (!orc.aprovacao
          ? '<button type="button" class="p-1.5 rounded-lg text-slate-700 hover:bg-slate-100 border-0 bg-transparent cursor-pointer" title="Registrar Aprovação com Anexo" data-action="quick-aprovar" data-codigo="' + esc(orc.codigo) + '">'
            + '<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg></button>'
          : '<button type="button" class="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50 border-0 bg-transparent cursor-pointer" title="Ver comprovante anexado" data-action="abrir-orc" data-codigo="' + esc(orc.codigo) + '">'
            + '<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"/></svg></button>')
        + '<a class="px-2.5 py-1 rounded-md text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 no-underline" href="#orcamento/' + encodeURIComponent(orc.codigo) + '">Abrir</a>'
        + "</div></td>";
      tbody.appendChild(tr);

      var card = document.createElement("div");
      card.className = "p-4 bg-white";
      card.innerHTML = ''
        + '<div class="flex items-center justify-between gap-2">'
        + '<a href="#orcamento/' + encodeURIComponent(orc.codigo) + '" class="font-bold text-slate-900 no-underline">' + esc(orc.codigo) + " · " + esc(cliente ? cliente.nome : "") + "</a>"
        + '<span class="chip chip-' + esc(orc.status) + '">' + esc(statusRotulo) + "</span>"
        + "</div>"
        + '<p class="text-xs text-slate-500 mt-1 m-0">' + esc(veiculo) + (orc.placa ? " · " + esc(orc.placa) : "") + (km !== "—" ? " · " + esc(km) : "") + "</p>"
        + '<p class="text-xs text-slate-600 mt-1 m-0">' + esc(resumoItens(orc.itens)) + "</p>"
        + '<div class="mt-3 flex items-center justify-between gap-2">'
        + '<strong class="dinheiro text-base text-slate-900">' + esc(total) + "</strong>"
        + '<div class="flex items-center gap-1.5">'
        + '<button type="button" class="btn btn-secondary !min-h-0 !py-1 !px-2.5 !text-xs" data-action="quick-whatsapp" data-codigo="' + esc(orc.codigo) + '">WhatsApp</button>'
        + (!orc.aprovacao ? '<button type="button" class="btn btn-ink !min-h-0 !py-1 !px-2.5 !text-xs" data-action="quick-aprovar" data-codigo="' + esc(orc.codigo) + '">Aprovar</button>' : "")
        + '<a class="btn btn-primary !min-h-0 !py-1 !px-2.5 !text-xs" href="#orcamento/' + encodeURIComponent(orc.codigo) + '">Abrir</a>'
        + "</div></div>";
      mobile.appendChild(card);
    });
  }

  function renderClientes() {
    document.title = "Clientes · " + ((db.empresa && db.empresa.nome) || "Serviço Certo");
    var q = normalizarBusca($("busca-clientes").value.trim());
    var qDig = digits(q);
    var lista = db.clientes.slice().filter(function (c) {
      if (!q) return true;
      if (normalizarBusca(c.codigo + " " + c.nome + " " + (c.endereco || "")).indexOf(q) >= 0) return true;
      if (qDig.length >= 3 && digits(c.telefone).indexOf(qDig) >= 0) return true;
      return false;
    }).sort(function (a, b) {
      return a.codigo.localeCompare(b.codigo);
    });

    var tbody = $("tabela-clientes-body");
    var vazia = $("lista-clientes-vazia");
    tbody.replaceChildren();
    if (!lista.length) {
      vazia.hidden = false;
      return;
    }
    vazia.hidden = true;

    lista.forEach(function (cli) {
      var qtdOrcs = db.orcamentos.filter(function (o) { return o.cliente_codigo === cli.codigo; }).length;
      var tr = document.createElement("tr");
      tr.innerHTML = ''
        + '<td class="font-bold text-slate-900 whitespace-nowrap">' + esc(cli.codigo) + "</td>"
        + '<td class="font-medium text-slate-800">' + esc(cli.nome) + "</td>"
        + '<td class="text-slate-600 whitespace-nowrap">' + esc(cli.telefone) + "</td>"
        + '<td class="text-slate-500">' + esc(cli.endereco || "—") + "</td>"
        + '<td class="text-slate-700">' + qtdOrcs + "</td>"
        + '<td class="text-right whitespace-nowrap">'
        + '<div class="inline-flex items-center gap-1.5">'
        + '<button type="button" class="btn btn-secondary !min-h-0 !py-1 !px-2.5 !text-xs" data-action="editar-cliente" data-codigo="' + esc(cli.codigo) + '">Editar</button>'
        + '<a class="btn btn-primary !min-h-0 !py-1 !px-2.5 !text-xs" href="#orcamento/novo/' + encodeURIComponent(cli.codigo) + '">+ Orçamento</a>'
        + "</div></td>";
      tbody.appendChild(tr);
    });
  }

  function renderConfiguracoes() {
    document.title = "Configurações · Serviço Certo";
    var emp = db.empresa || empresaPadrao();
    $("cfg_nome").value = emp.nome || "";
    $("cfg_documento").value = emp.documento || "";
    $("cfg_telefone").value = emp.telefone || "";
    $("cfg_cidade").value = emp.cidade || "";
    $("cfg_garantia").value = emp.garantia || GARANTIA_PADRAO;
    $("cfg_template").value = db.template || TEMPLATE_PADRAO;
  }

  function abrirModalCliente(codigo) {
    var cli = codigo ? db.clientes.find(function (c) { return c.codigo === codigo; }) : null;
    $("erro-modal-cliente").hidden = true;
    $("titulo-modal-cliente").textContent = cli ? "Editar Cliente" : "Novo Cliente";
    $("modal_cli_codigo").value = cli ? cli.codigo : "";
    $("modal_cli_codigo_view").textContent = cli ? cli.codigo : nextCode(db.clientes, "CLI");
    $("modal_cli_nome").value = cli ? cli.nome : "";
    $("modal_cli_telefone").value = cli ? cli.telefone : "";
    $("modal_cli_endereco").value = cli ? (cli.endereco || "") : "";
    abrirModal("modal-cliente");
  }

  function salvarModalCliente() {
    var codigo = $("modal_cli_codigo").value;
    var nome = $("modal_cli_nome").value.trim();
    var telefone = formatPhone($("modal_cli_telefone").value);
    var endereco = $("modal_cli_endereco").value.trim();
    var fone = digits(telefone);
    var erro = $("erro-modal-cliente");
    erro.hidden = true;

    if (!nome) {
      erro.hidden = false;
      erro.textContent = "Informe o nome do cliente.";
      $("modal_cli_nome").focus();
      return;
    }
    if (fone.length < 10 || fone.length > 11) {
      erro.hidden = false;
      erro.textContent = "Informe o telefone com DDD (10 ou 11 dígitos).";
      $("modal_cli_telefone").focus();
      return;
    }
    var dono = db.clientes.find(function (c) { return digits(c.telefone) === fone && c.codigo !== codigo; });
    if (dono) {
      erro.hidden = false;
      erro.textContent = "Telefone já cadastrado em " + dono.codigo + " · " + dono.nome + ".";
      return;
    }
    if (codigo) {
      var cli = db.clientes.find(function (c) { return c.codigo === codigo; });
      if (cli) {
        cli.nome = nome;
        cli.telefone = telefone;
        cli.endereco = endereco;
      }
    } else {
      db.clientes.push({
        codigo: nextCode(db.clientes, "CLI"),
        nome: nome,
        telefone: telefone,
        endereco: endereco
      });
    }
    if (!save()) return;
    fecharModal("modal-cliente");
    renderClientes();
    toast(codigo ? "Cliente atualizado." : "Cliente cadastrado.");
  }

  function abrirPelaRota(codigo, extra) {
    if (!codigo || codigo === "novo") {
      limparFormulario(extra || "");
      return;
    }
    var orc = db.orcamentos.find(function (itemOrc) { return itemOrc.codigo === codigo; });
    if (!orc) {
      toast("Orçamento não encontrado.");
      if (location.hash !== "#painel") location.hash = "#painel";
      else renderPainel();
      return;
    }
    preencherFormulario(orc);
  }

  function parseRota() {
    var raw = (location.hash || "#painel").replace(/^#/, "");
    var partes = raw.split("/");
    var tela = decodeURIComponent(partes[0] || "painel");
    if (tela === "comercial") return { tela: "comercial" };
    if (tela === "clientes") return { tela: "clientes" };
    if (tela === "configuracoes") return { tela: "configuracoes" };
    if (tela === "backup") return { tela: "backup" };
    if (tela === "orcamento") {
      return {
        tela: "orcamento",
        codigo: decodeURIComponent(partes[1] || "novo"),
        extra: partes[2] ? decodeURIComponent(partes[2]) : ""
      };
    }
    return { tela: "painel" };
  }

  function fecharModais() {
    document.querySelectorAll(".modal").forEach(function (modal) { modal.hidden = true; });
  }

  function fecharModal(id) {
    var modal = $(id);
    if (modal) modal.hidden = true;
    orcamentoModalAlvo = null;
    if (focoAnterior && focoAnterior.focus) focoAnterior.focus();
  }

  function abrirModal(id) {
    focoAnterior = document.activeElement;
    fecharModais();
    var modal = $(id);
    modal.hidden = false;
    var painel = modal.querySelector(".modal-panel") || modal.querySelector("form");
    if (painel) painel.scrollTop = 0;
    var foco = modal.querySelector("input:not([type='hidden']):not([type='file']), textarea");
    if (foco) foco.focus();
  }

  function setNav(tela) {
    var atual = tela === "orcamento" ? "painel" : tela;
    document.querySelectorAll("[data-nav]").forEach(function (link) {
      if (link.dataset.nav === atual) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
  }

  function route() {
    var rota = parseRota();
    fecharModais();
    $("tela-painel").hidden = rota.tela !== "painel";
    $("tela-orcamento").hidden = rota.tela !== "orcamento";
    $("tela-clientes").hidden = rota.tela !== "clientes";
    $("tela-configuracoes").hidden = rota.tela !== "configuracoes";
    $("tela-backup").hidden = rota.tela !== "backup";
    $("tela-comercial").hidden = rota.tela !== "comercial";
    setNav(rota.tela);
    if (rota.tela === "painel") renderPainel();
    if (rota.tela === "orcamento") abrirPelaRota(rota.codigo, rota.extra);
    if (rota.tela === "clientes") renderClientes();
    if (rota.tela === "configuracoes") renderConfiguracoes();
    if (rota.tela === "backup") document.title = "Backup · Serviço Certo";
    if (rota.tela === "comercial") {
      document.title = "Sobre o Sistema & Valores · " + ((db.empresa && db.empresa.nome) || "Serviço Certo");
    }
  }

  function atualizarLinkWhatsapp(cliente) {
    var link = $("link-whatsapp");
    var aviso = $("aviso-whatsapp");
    var fone = digits(cliente && cliente.telefone);
    var texto = $("mensagem_final").value;
    if (fone.length < 10) {
      link.href = "https://wa.me/";
      link.dataset.longo = "0";
      aviso.hidden = false;
      aviso.textContent = "Cadastre um telefone com DDD para abrir a conversa diretamente.";
      return;
    }
    var numero = fone.indexOf("55") === 0 ? fone : "55" + fone;
    var base = "https://wa.me/" + numero;
    var url = base + "?text=" + encodeURIComponent(texto);
    aviso.hidden = true;
    if (url.length > 1800) {
      link.href = base;
      link.dataset.longo = "1";
      link.dataset.base = base;
      aviso.hidden = false;
      aviso.textContent = "Mensagem longa: ao clicar em Abrir no WhatsApp, o texto será copiado para você colar.";
      return;
    }
    link.href = url;
    link.dataset.longo = "0";
    link.dataset.base = base;
  }

  function abrirWhatsappPorRegistro(registro) {
    if (!registro) return;
    orcamentoModalAlvo = registro.codigo;
    var cliente = clienteDe(registro);
    $("template_mensagem").value = db.template || TEMPLATE_PADRAO;
    $("mensagem_final").value = mensagemDo(registro);
    var caixa = $("caixa-marcar-enviado");
    caixa.hidden = registro.status !== "rascunho";
    $("marcar_enviado").checked = registro.status === "rascunho";
    abaWhatsapp("mensagem");
    atualizarLinkWhatsapp(cliente);
    abrirModal("modal-whatsapp");
  }

  function abrirWhatsapp() {
    var base = orcamentoAberto ? db.orcamentos.find(function (orc) { return orc.codigo === orcamentoAberto; }) : null;
    var registro = base && base.aprovacao ? base : salvar({ nivel: "enviar", silencioso: true });
    if (!registro) return;
    abrirWhatsappPorRegistro(registro);
  }

  function abaWhatsapp(aba) {
    var mensagem = aba !== "modelo";
    $("aba-mensagem").hidden = !mensagem;
    $("aba-modelo").hidden = mensagem;
    $("tab-mensagem").setAttribute("aria-selected", mensagem ? "true" : "false");
    $("tab-modelo").setAttribute("aria-selected", mensagem ? "false" : "true");
  }

  function talvezMarcarEnviado() {
    var caixa = $("caixa-marcar-enviado");
    var codigoAlvo = orcamentoModalAlvo || orcamentoAberto;
    if (caixa.hidden || !$("marcar_enviado").checked || !codigoAlvo) return "";
    var orc = db.orcamentos.find(function (itemOrc) { return itemOrc.codigo === codigoAlvo; });
    if (!orc || orc.status !== "rascunho" || orc.aprovacao) return "";
    orc.status = "enviado";
    orc.atualizado_em = new Date().toISOString();
    if (!save()) return "";
    if (orcamentoAberto === orc.codigo) atualizarChrome(orc);
    if (!$("tela-painel").hidden) renderPainel();
    caixa.hidden = true;
    return " Orçamento marcado como enviado.";
  }

  function copiarMensagem() {
    var texto = $("mensagem_final").value;
    function concluir() {
      var extra = talvezMarcarEnviado();
      toast("Mensagem copiada." + extra);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(texto).then(concluir).catch(function () {
        $("mensagem_final").focus();
        $("mensagem_final").select();
        document.execCommand("copy");
        concluir();
      });
      return;
    }
    $("mensagem_final").focus();
    $("mensagem_final").select();
    document.execCommand("copy");
    concluir();
  }

  function abrirAprovacaoPorRegistro(registro) {
    if (!registro) return;
    if (registro.aprovacao) {
      toast("Este orçamento já possui aprovação registrada.");
      return;
    }
    orcamentoModalAlvo = registro.codigo;
    pendingAnexo = null;
    $("form-aprovacao").reset();
    $("aprovacao_data").value = toDatetimeLocal(new Date());
    $("aprovacao-preview").hidden = true;
    $("aprovacao-preview-img").hidden = true;
    $("aprovacao-preview-img").removeAttribute("src");
    $("aprovacao-preview-nome").textContent = "";
    $("erro-aprovacao").hidden = true;
    $("btn-confirmar-aprovacao").disabled = true;
    $("aprovacao-resumo").textContent = resumoAprovacao(registro);
    abrirModal("modal-aprovacao");
  }

  function abrirAprovacao() {
    var registro = salvar({ nivel: "enviar", silencioso: true });
    if (!registro) return;
    abrirAprovacaoPorRegistro(registro);
  }

  function resumoAprovacao(orc) {
    var cliente = clienteDe(orc);
    return orc.codigo + " · " + (cliente ? cliente.nome : "") + " · " + (orc.placa || "sem placa") + " · " + formatMoney(totalDe(orc.itens));
  }

  function lerArquivo(file) {
    return new Promise(function (resolve, reject) {
      var tipo = tipoArquivo(file);
      if (!tipo) {
        reject(new Error("Selecione uma imagem (JPG/PNG) ou arquivo PDF."));
        return;
      }
      if (tipo === "pdf") {
        if (file.size > 1600000) {
          reject(new Error("Esse PDF passa de 1,6 MB. Na demo, use um PDF menor ou imagem."));
          return;
        }
        var reader = new FileReader();
        reader.onload = function () {
          resolve({ nome: file.name, tipo: "application/pdf", dados: reader.result });
        };
        reader.onerror = function () { reject(new Error("Não foi possível ler o arquivo.")); };
        reader.readAsDataURL(file);
        return;
      }
      if (file.size > 8000000) {
        reject(new Error("Imagem muito grande. Selecione uma menor."));
        return;
      }
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        URL.revokeObjectURL(url);
        var dados = comprimirImagem(img);
        if (!dados) {
          reject(new Error("Não foi possível reduzir a imagem."));
          return;
        }
        resolve({ nome: nomeJpeg(file.name), tipo: "image/jpeg", dados: dados });
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error("Não foi possível ler a imagem. Use JPG, PNG ou PDF."));
      };
      img.src = url;
    });
  }

  function tipoArquivo(file) {
    var nome = String(file.name || "").toLowerCase();
    if ((file.type || "").indexOf("image/") === 0 || /\.(png|jpe?g|gif|webp|bmp)$/.test(nome)) return "imagem";
    if (file.type === "application/pdf" || nome.endsWith(".pdf")) return "pdf";
    return "";
  }

  function nomeJpeg(nome) {
    var base = String(nome || "comprovante").replace(/\.\w+$/, "");
    return (base || "comprovante") + ".jpg";
  }

  function comprimirImagem(img) {
    var tentativas = [{ lado: 1200, qualidade: 0.72 }, { lado: 900, qualidade: 0.55 }];
    var melhor = "";
    for (var i = 0; i < tentativas.length; i += 1) {
      var maximo = tentativas[i].lado;
      var escala = Math.min(1, maximo / Math.max(img.width, img.height));
      var canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * escala));
      canvas.height = Math.max(1, Math.round(img.height * escala));
      var ctx = canvas.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      melhor = canvas.toDataURL("image/jpeg", tentativas[i].qualidade);
      if (melhor.length < 1200000) return melhor;
    }
    return melhor.length < 1800000 ? melhor : "";
  }

  function mostrarPreviewAnexo(anexo) {
    var box = $("aprovacao-preview");
    var img = $("aprovacao-preview-img");
    box.hidden = false;
    $("aprovacao-preview-nome").textContent = anexo.nome;
    if (anexo.tipo.indexOf("image/") === 0) {
      img.hidden = false;
      img.src = anexo.dados;
    } else {
      img.hidden = true;
      img.removeAttribute("src");
    }
  }

  function processarArquivoSelecionado(file) {
    pendingAnexo = null;
    $("btn-confirmar-aprovacao").disabled = true;
    $("erro-aprovacao").hidden = true;
    if (!file) {
      $("aprovacao-preview").hidden = true;
      return;
    }
    $("aprovacao-preview").hidden = false;
    $("aprovacao-preview-img").hidden = true;
    $("aprovacao-preview-nome").textContent = "Carregando " + file.name + "…";
    lerArquivo(file).then(function (anexo) {
      pendingAnexo = anexo;
      mostrarPreviewAnexo(anexo);
      $("btn-confirmar-aprovacao").disabled = false;
    }).catch(function (erro) {
      pendingAnexo = null;
      $("aprovacao-preview").hidden = true;
      $("erro-aprovacao").hidden = false;
      $("erro-aprovacao").textContent = erro.message || "Não foi possível ler o arquivo.";
    });
  }

  function confirmarAprovacao() {
    $("erro-aprovacao").hidden = true;
    if (!pendingAnexo) {
      $("erro-aprovacao").hidden = false;
      $("erro-aprovacao").textContent = "Selecione uma imagem ou PDF. O comprovante é obrigatório.";
      return;
    }
    var quando = fromDatetimeLocal($("aprovacao_data").value);
    if (!quando) {
      $("erro-aprovacao").hidden = false;
      $("erro-aprovacao").textContent = "Informe a data e a hora da aprovação.";
      $("aprovacao_data").focus();
      return;
    }
    var alvo = orcamentoModalAlvo || orcamentoAberto;
    var registro = db.orcamentos.find(function (orc) { return orc.codigo === alvo; });
    if (!registro || registro.aprovacao) {
      toast("Este orçamento já possui aprovação registrada.");
      return;
    }
    var backup = JSON.stringify(db);
    registro.aprovacao = {
      arquivo_nome: pendingAnexo.nome,
      arquivo_tipo: pendingAnexo.tipo,
      arquivo_dados: pendingAnexo.dados,
      data_hora: quando,
      observacao: $("aprovacao_observacao").value.trim()
    };
    registro.status = "aprovado";
    registro.atualizado_em = new Date().toISOString();
    if (!save()) {
      db = JSON.parse(backup);
      return;
    }
    pendingAnexo = null;
    fecharModal("modal-aprovacao");
    if (orcamentoAberto === registro.codigo) {
      preencherFormulario(registro);
      $("bloco-comprovante").scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
    if (!$("tela-painel").hidden) renderPainel();
    toast("Aprovação registrada! Os valores foram travados.");
  }

  function mudarStatus(novo) {
    var orc = db.orcamentos.find(function (itemOrc) { return itemOrc.codigo === orcamentoAberto; });
    if (!orc || !orc.aprovacao) return;
    var fluxo = { aprovado: "em_execucao", em_execucao: "concluido" };
    if (fluxo[orc.status] !== novo) return;
    var backup = JSON.stringify(db);
    orc.status = novo;
    orc.atualizado_em = new Date().toISOString();
    if (!save()) {
      db = JSON.parse(backup);
      return;
    }
    atualizarChrome(orc);
    toast(novo === "em_execucao" ? "Orçamento marcado Em Execução." : "Atendimento concluído.");
  }

  function excluirRascunho(btn) {
    var orc = db.orcamentos.find(function (itemOrc) { return itemOrc.codigo === orcamentoAberto; });
    if (!orc || orc.status !== "rascunho" || orc.aprovacao) return;
    if (btn.dataset.confirmar !== "1") {
      btn.dataset.confirmar = "1";
      btn.textContent = "Confirmar Exclusão";
      setTimeout(function () {
        if (btn.dataset.confirmar === "1") {
          btn.dataset.confirmar = "0";
          btn.textContent = "Excluir Rascunho";
        }
      }, 4000);
      return;
    }
    var backup = JSON.stringify(db);
    db.orcamentos = db.orcamentos.filter(function (itemOrc) { return itemOrc.codigo !== orc.codigo; });
    if (!save()) {
      db = JSON.parse(backup);
      return;
    }
    orcamentoAberto = null;
    toast("Rascunho excluído.");
    location.hash = "#painel";
  }

  function restaurarExemplo(btn) {
    if (btn && btn.dataset.confirmar !== "1") {
      btn.dataset.confirmar = "1";
      var textoOriginal = btn.textContent;
      btn.dataset.textoOriginal = textoOriginal;
      btn.textContent = "Confirmar restauração?";
      setTimeout(function () {
        if (btn.dataset.confirmar === "1") {
          btn.dataset.confirmar = "0";
          btn.textContent = btn.dataset.textoOriginal || "Restaurar dados de exemplo";
        }
      }, 4000);
      return;
    }
    if (btn) {
      btn.dataset.confirmar = "0";
      btn.textContent = btn.dataset.textoOriginal || "Restaurar dados de exemplo";
    }
    db = defaultDb();
    if (!save()) return;
    atualizarCabecalhoEmpresa();
    filtroStatus = "";
    $("busca").value = "";
    orcamentoAberto = null;
    toast("Dados de exemplo restaurados.");
    route();
  }

  function salvarTemplate(valor) {
    var texto = String(valor || "").trim();
    if (!texto) {
      toast("O modelo não pode ficar vazio.");
      return;
    }
    db.template = valor;
    if (!save()) return;
    toast("Modelo padrão salvo.");
  }

  function restaurarTemplate() {
    db.template = TEMPLATE_PADRAO;
    $("template_mensagem").value = TEMPLATE_PADRAO;
    $("cfg_template").value = TEMPLATE_PADRAO;
    if (!save()) return;
    toast("Modelo original restaurado.");
  }

  function aplicarTemplateNaMensagem() {
    var alvo = orcamentoModalAlvo || orcamentoAberto;
    if (!alvo) return;
    var orc = db.orcamentos.find(function (itemOrc) { return itemOrc.codigo === alvo; });
    if (!orc) return;
    var textoModelo = $("template_mensagem").value.trim() ? $("template_mensagem").value : (db.template || TEMPLATE_PADRAO);
    $("mensagem_final").value = aplicarVariaveis(textoModelo, contextoMensagem(orc));
    atualizarLinkWhatsapp(clienteDe(orc));
    abaWhatsapp("mensagem");
    toast("Mensagem atualizada a partir do modelo.");
  }

  function exportarBackupJson() {
    var conteudo = JSON.stringify(db, null, 2);
    var blob = new Blob([conteudo], { type: "application/json;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "servicocerto-demo-backup-" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    toast("Backup JSON gerado.");
  }

  function importarBackupJson(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = JSON.parse(reader.result);
        if (!parsed || !Array.isArray(parsed.clientes) || !Array.isArray(parsed.orcamentos)) {
          toast("Arquivo de backup inválido.");
          return;
        }
        if (!parsed.empresa) parsed.empresa = empresaPadrao();
        if (!parsed.template) parsed.template = TEMPLATE_PADRAO;
        db = parsed;
        if (!save()) return;
        atualizarCabecalhoEmpresa();
        toast("Backup restaurado com sucesso.");
        route();
      } catch (erro) {
        toast("Não foi possível ler o arquivo JSON.");
      }
    };
    reader.readAsText(file);
  }

  function bind() {
    document.addEventListener("click", function (evento) {
      var el = evento.target.closest("[data-action]");
      if (el && !el.disabled) {
        var acao = el.dataset.action;
        if (acao === "filtrar-status") {
          filtroStatus = filtroStatus === el.dataset.status ? "" : el.dataset.status;
          renderPainel();
          return;
        }
        if (acao === "limpar-filtros") {
          filtroStatus = "";
          $("busca").value = "";
          renderPainel();
          return;
        }
        if (acao === "quick-whatsapp") {
          var orcW = db.orcamentos.find(function (o) { return o.codigo === el.dataset.codigo; });
          abrirWhatsappPorRegistro(orcW);
          return;
        }
        if (acao === "quick-aprovar") {
          var orcA = db.orcamentos.find(function (o) { return o.codigo === el.dataset.codigo; });
          abrirAprovacaoPorRegistro(orcA);
          return;
        }
        if (acao === "abrir-orc") {
          location.hash = "#orcamento/" + encodeURIComponent(el.dataset.codigo);
          return;
        }
        if (acao === "adicionar-item" || acao === "adicionar-item-geral") {
          var linha = novaLinha(acao === "adicionar-item-geral" ? { categoria: "servicos_gerais", quantidade: 1 } : null);
          $("lista-itens").appendChild(linha);
          var campo = linha.querySelector("[name=item_descricao]");
          if (campo) campo.focus();
          recalc();
          return;
        }
        if (acao === "remover-item") {
          var row = el.closest("[data-item]");
          if (row) row.remove();
          recalc();
          return;
        }
        if (acao === "salvar") salvar({ nivel: "rascunho" });
        if (acao === "marcar-enviado") salvar({ nivel: "enviar", status: "enviado" });
        if (acao === "abrir-whatsapp") abrirWhatsapp();
        if (acao === "abrir-aprovacao") abrirAprovacao();
        if (acao === "marcar-execucao") mudarStatus("em_execucao");
        if (acao === "marcar-concluido") mudarStatus("concluido");
        if (acao === "excluir") excluirRascunho(el);
        if (acao === "restaurar-exemplo") restaurarExemplo(el);
        if (acao === "copiar-mensagem") copiarMensagem();
        if (acao === "aba-whatsapp") abaWhatsapp(el.dataset.aba);
        if (acao === "salvar-template") salvarTemplate($("template_mensagem").value);
        if (acao === "salvar-template-cfg") salvarTemplate($("cfg_template").value);
        if (acao === "restaurar-template" || acao === "restaurar-template-cfg") restaurarTemplate();
        if (acao === "aplicar-template") aplicarTemplateNaMensagem();
        if (acao === "fechar-modal") fecharModal(el.dataset.modal);
        if (acao === "abrir-novo-cliente") abrirModalCliente("");
        if (acao === "editar-cliente") abrirModalCliente(el.dataset.codigo);
        if (acao === "exportar-backup") exportarBackupJson();
        if (acao === "imprimir") window.print();
        return;
      }

      if (evento.target.closest("[data-stop-row]")) return;
      var tr = evento.target.closest("tr[data-open-orc]");
      if (tr) {
        location.hash = "#orcamento/" + encodeURIComponent(tr.dataset.openOrc);
      }
    });

    document.querySelectorAll(".modal").forEach(function (modal) {
      modal.addEventListener("click", function (evento) {
        if (evento.target === modal) fecharModal(modal.id);
      });
    });

    document.addEventListener("keydown", function (evento) {
      if (evento.key !== "Escape") return;
      var aberto = Array.prototype.find.call(document.querySelectorAll(".modal"), function (modal) {
        return !modal.hidden;
      });
      if (aberto) fecharModal(aberto.id);
    });

    $("busca").addEventListener("input", renderPainel);
    $("filtro-select").addEventListener("change", function () {
      filtroStatus = $("filtro-select").value;
      renderPainel();
    });
    $("busca-clientes").addEventListener("input", renderClientes);

    $("form-orcamento").addEventListener("submit", function (evento) {
      evento.preventDefault();
      salvar({ nivel: "rascunho" });
    });
    $("cliente_codigo").addEventListener("change", function () {
      if (!carregando) onClienteChange();
    });
    $("cliente_telefone").addEventListener("blur", function () {
      if ($("cliente_telefone").value.trim()) $("cliente_telefone").value = formatPhone($("cliente_telefone").value);
    });
    $("placa").addEventListener("blur", function () {
      $("placa").value = normalizarPlaca($("placa").value);
    });
    $("quilometragem").addEventListener("input", function () {
      $("quilometragem").value = digits($("quilometragem").value).slice(0, 7);
    });
    $("ano").addEventListener("input", function () {
      $("ano").value = digits($("ano").value).slice(0, 4);
    });

    $("lista-itens").addEventListener("input", function (evento) {
      if (!evento.target.name) return;
      recalc();
    });
    $("lista-itens").addEventListener("change", function (evento) {
      if (evento.target.name === "item_categoria") atualizarOrigem(evento.target.closest("[data-item]"));
    });
    $("lista-itens").addEventListener("focusout", function (evento) {
      if (evento.target.name === "item_valor_unitario" && evento.target.value.trim()) {
        evento.target.value = formatMoneyInput(parseMoney(evento.target.value));
        recalc();
      }
      if (evento.target.name === "item_quantidade" && evento.target.value.trim()) {
        evento.target.value = formatQty(parseMoney(evento.target.value));
        recalc();
      }
    });

    $("form-aprovacao").addEventListener("submit", function (evento) {
      evento.preventDefault();
      confirmarAprovacao();
    });
    $("aprovacao_arquivo").addEventListener("change", function () {
      var input = $("aprovacao_arquivo");
      processarArquivoSelecionado(input.files && input.files[0]);
    });

    var dropzone = $("dropzone-aprovacao");
    dropzone.addEventListener("dragover", function (e) {
      e.preventDefault();
      dropzone.classList.add("dragover");
    });
    dropzone.addEventListener("dragleave", function () {
      dropzone.classList.remove("dragover");
    });
    dropzone.addEventListener("drop", function (e) {
      e.preventDefault();
      dropzone.classList.remove("dragover");
      var file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) processarArquivoSelecionado(file);
    });

    $("form-modal-cliente").addEventListener("submit", function (evento) {
      evento.preventDefault();
      salvarModalCliente();
    });
    $("modal_cli_telefone").addEventListener("blur", function () {
      if ($("modal_cli_telefone").value.trim()) $("modal_cli_telefone").value = formatPhone($("modal_cli_telefone").value);
    });

    $("form-config-empresa").addEventListener("submit", function (evento) {
      evento.preventDefault();
      var nome = $("cfg_nome").value.trim();
      if (!nome) {
        toast("Informe o nome fantasia da empresa.");
        $("cfg_nome").focus();
        return;
      }
      db.empresa = {
        nome: nome,
        documento: $("cfg_documento").value.trim(),
        telefone: formatPhone($("cfg_telefone").value),
        cidade: $("cfg_cidade").value.trim(),
        garantia: $("cfg_garantia").value.trim() || GARANTIA_PADRAO,
        nicho: "Oficina mecânica / Funilaria / Auto elétrica"
      };
      if (!save()) return;
      atualizarCabecalhoEmpresa();
      toast("Configurações salvas neste navegador.");
    });

    $("input-importar-backup").addEventListener("change", function () {
      var file = this.files && this.files[0];
      importarBackupJson(file);
      this.value = "";
    });

    $("mensagem_final").addEventListener("input", function () {
      var alvo = orcamentoModalAlvo || orcamentoAberto;
      if (!alvo) return;
      var orc = db.orcamentos.find(function (itemOrc) { return itemOrc.codigo === alvo; });
      atualizarLinkWhatsapp(orc ? clienteDe(orc) : null);
    });

    $("link-whatsapp").addEventListener("click", function (evento) {
      if ($("link-whatsapp").dataset.longo === "1") {
        evento.preventDefault();
        var texto = $("mensagem_final").value;
        var abrir = function () {
          var extra = talvezMarcarEnviado();
          window.open($("link-whatsapp").dataset.base || "https://wa.me/", "_blank", "noopener");
          toast("A mensagem foi copiada. Cole no WhatsApp." + extra);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(texto).then(abrir).catch(abrir);
        } else abrir();
        return;
      }
      var extra = talvezMarcarEnviado();
      if (extra) toast(extra.trim());
    });

    $("btn-contato").href = "https://api.whatsapp.com/send?text=" + encodeURIComponent(TEXTO_CONTATO);
    window.addEventListener("hashchange", route);
  }

  document.addEventListener("DOMContentLoaded", function () {
    db = carregar();
    atualizarCabecalhoEmpresa();
    bind();
    route();
  });
})();
