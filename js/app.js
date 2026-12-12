(function () {
  "use strict";

  var STORAGE_KEY = "servicocerto.demo.v3";
  var TEXTO_CONTATO = "Olá, Luan. Vi a demonstração do Serviço Certo e quero conversar sobre a implantação na minha empresa.";
  var MENSAGEM_BASE = "Olá, {{cliente_nome}}.\n\nSegue o orçamento {{orcamento_codigo}} no valor de {{total}}.\n\n{{itens}}\n\nGarantia: {{garantia}}\n\n{{empresa_nome}}\n{{empresa_telefone}}";

  var NICHOS = {
    oficina_mecanica: {
      nome: "Oficina Mecânica",
      empresa: "Auto Center Silva",
      endereco: "Rua das Oficinas, 100",
      identificador: "placa",
      campos: [
        { id: "placa", rotulo: "Placa", obrigatorio: true },
        { id: "marca", rotulo: "Marca" },
        { id: "modelo", rotulo: "Modelo" },
        { id: "ano", rotulo: "Ano" },
        { id: "quilometragem", rotulo: "Quilometragem" },
        { id: "relato", rotulo: "Relato do cliente", longo: true }
      ],
      categorias: [
        { id: "servico_geral", rotulo: "Serviços Gerais / Outros" },
        { id: "peca", rotulo: "Peça" },
        { id: "servico", rotulo: "Serviço automotivo" },
        { id: "mecanica", rotulo: "Mecânica" },
        { id: "funilaria", rotulo: "Funilaria" },
        { id: "auto_eletrica", rotulo: "Auto Elétrica" }
      ],
      catalogo: [
        { nome: "Mão de obra geral", valor: 120, categoria: "servico_geral" },
        { nome: "Peça de reposição", valor: 90, categoria: "peca" },
        { nome: "Troca de óleo e filtro", valor: 180, categoria: "mecanica" },
        { nome: "Revisão de freios", valor: 250, categoria: "mecanica" },
        { nome: "Funilaria de peça", valor: 320, categoria: "funilaria" },
        { nome: "Pintura de peça", valor: 280, categoria: "funilaria" },
        { nome: "Diagnóstico elétrico", valor: 150, categoria: "auto_eletrica" }
      ]
    },
    informatica: {
      nome: "Informática",
      empresa: "Bits & Cia",
      endereco: "Rua dos Bits, 20",
      identificador: "equipamento",
      campos: [
        { id: "equipamento", rotulo: "Equipamento", obrigatorio: true },
        { id: "marca", rotulo: "Marca" },
        { id: "modelo", rotulo: "Modelo" },
        { id: "numero_serie", rotulo: "Número de série" },
        { id: "sistema", rotulo: "Sistema" },
        { id: "relato", rotulo: "Relato do cliente", longo: true }
      ],
      categorias: [
        { id: "servico_geral", rotulo: "Serviços Gerais / Outros" },
        { id: "peca_informatica", rotulo: "Peça de informática" },
        { id: "suporte_tecnico", rotulo: "Suporte técnico" },
        { id: "redes", rotulo: "Redes" },
        { id: "hardware", rotulo: "Hardware" }
      ],
      catalogo: [
        { nome: "Mão de obra geral", valor: 120, categoria: "servico_geral" },
        { nome: "Peça de informática", valor: 90, categoria: "peca_informatica" },
        { nome: "Formatação com backup", valor: 180, categoria: "suporte_tecnico" },
        { nome: "Configuração de rede", valor: 160, categoria: "redes" },
        { nome: "Troca de componente", valor: 140, categoria: "hardware" }
      ]
    },
    refrigeracao: {
      nome: "Refrigeração",
      empresa: "Clima Certo",
      endereco: "Avenida do Clima, 30",
      identificador: "aparelho",
      campos: [
        { id: "aparelho", rotulo: "Aparelho", obrigatorio: true },
        { id: "marca", rotulo: "Marca" },
        { id: "modelo", rotulo: "Modelo" },
        { id: "capacidade", rotulo: "Capacidade" },
        { id: "local_instalacao", rotulo: "Local da instalação" },
        { id: "relato", rotulo: "Relato do cliente", longo: true }
      ],
      categorias: [
        { id: "servico_geral", rotulo: "Serviços Gerais / Outros" },
        { id: "peca_refrigeracao", rotulo: "Peça de refrigeração" },
        { id: "instalacao_ar", rotulo: "Instalação" },
        { id: "manutencao_ar", rotulo: "Manutenção" },
        { id: "higienizacao_ar", rotulo: "Higienização" }
      ],
      catalogo: [
        { nome: "Mão de obra geral", valor: 120, categoria: "servico_geral" },
        { nome: "Peça de refrigeração", valor: 110, categoria: "peca_refrigeracao" },
        { nome: "Instalação de aparelho", valor: 450, categoria: "instalacao_ar" },
        { nome: "Recarga de gás", valor: 220, categoria: "manutencao_ar" },
        { nome: "Higienização de aparelho", valor: 160, categoria: "higienizacao_ar" }
      ]
    },
    manutencao_predial: {
      nome: "Manutenção Predial",
      empresa: "Predial Silva",
      endereco: "Rua do Prédio, 40",
      identificador: "local",
      campos: [
        { id: "local", rotulo: "Local", obrigatorio: true },
        { id: "tipo_imovel", rotulo: "Tipo do imóvel" },
        { id: "pavimento", rotulo: "Pavimento" },
        { id: "relato", rotulo: "Relato do cliente", longo: true }
      ],
      categorias: [
        { id: "servico_geral", rotulo: "Serviços Gerais / Outros" },
        { id: "material_predial", rotulo: "Material" },
        { id: "eletrica_predial", rotulo: "Elétrica" },
        { id: "hidraulica_predial", rotulo: "Hidráulica" },
        { id: "civil_predial", rotulo: "Civil" }
      ],
      catalogo: [
        { nome: "Mão de obra geral", valor: 120, categoria: "servico_geral" },
        { nome: "Material de obra", valor: 70, categoria: "material_predial" },
        { nome: "Reparo elétrico", valor: 180, categoria: "eletrica_predial" },
        { nome: "Reparo hidráulico", valor: 200, categoria: "hidraulica_predial" },
        { nome: "Reparo civil", valor: 250, categoria: "civil_predial" }
      ]
    }
  };

  var db = null;
  var editando = null;
  var arquivoAprovacao = null;

  function $(id) { return document.getElementById(id); }
  function esc(valor) {
    return String(valor == null ? "" : valor)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function digits(valor) { return String(valor || "").replace(/\D/g, ""); }
  function nicho() { return NICHOS[db.nicho_id] || NICHOS.oficina_mecanica; }
  function travado(orc) { return orc && ["aprovado", "em_execucao", "concluido"].indexOf(orc.status) >= 0; }

  function money(numero) {
    var n = Math.round((Number(numero) || 0) * 100) / 100;
    return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  }
  function parseMoney(valor) {
    var texto = String(valor || "").trim();
    if (!texto) return 0;
    if (texto.indexOf(",") >= 0) texto = texto.replace(/\./g, "").replace(",", ".");
    var n = Number(texto);
    return isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : 0;
  }
  function formatPhone(valor) {
    var d = digits(valor).slice(0, 11);
    if (d.length < 10) return d;
    return "(" + d.slice(0, 2) + ") " + (d.length === 11 ? d.slice(2, 7) + "-" + d.slice(7) : d.slice(2, 6) + "-" + d.slice(6));
  }
  function hojeISO() { return new Date().toISOString(); }
  function diaDe(iso) { return String(iso || "").slice(0, 10); }
  function formatDia(iso) {
    var p = diaDe(iso).split("-");
    return p.length === 3 ? p[2] + "/" + p[1] + "/" + p[0] : "";
  }

  function linhaValor(item) {
    if (item.origem === "cliente") return 0;
    return (Number(item.quantidade) || 0) * (Number(item.valor) || 0);
  }
  function totais(orc) {
    var sub = (orc.itens || []).reduce(function (s, item) { return s + linhaValor(item); }, 0);
    var desc = 0;
    if (orc.desconto_tipo === "valor") desc = Math.min(sub, Number(orc.desconto_numero) || 0);
    if (orc.desconto_tipo === "percentual") desc = sub * ((Number(orc.desconto_numero) || 0) / 100);
    return { subtotal: sub, desconto: desc, total: Math.max(0, sub - desc) };
  }
  function totalCobrado(orc) {
    if (orc.total_aprovado != null) return Number(orc.total_aprovado);
    return totais(orc).total;
  }

  function exemplo() {
    var clientes = [
      { codigo: "CLI-0001", nome: "Ana Lima", telefone: "11988880000", cpf: "", endereco: "Rua das Flores, 10" },
      { codigo: "CLI-0002", nome: "Carlos Mendes", telefone: "11977776666", cpf: "", endereco: "" }
    ];
    function orc(codigo, cliente, nichoId, campos, itens, status, dias) {
      var data = new Date();
      data.setDate(data.getDate() - dias);
      var base = {
        codigo: codigo, cliente_codigo: cliente, nicho_id: nichoId, status: status,
        campos: campos, identificador: campos[NICHOS[nichoId].identificador] || "",
        itens: itens, desconto_tipo: "nenhum", desconto_numero: 0,
        garantia: "Garantia de 90 dias para os serviços executados.",
        criado_em: data.toISOString(), aprovado_em: null, cobrado_em: null,
        aprovacao: null, total_aprovado: null, imagem: null
      };
      if (status === "concluido") {
        base.aprovado_em = data.toISOString();
        base.cobrado_em = data.toISOString();
        base.aprovacao = { tipo: "sem_evidencia", nome: "", dados: "", quando: data.toISOString() };
        base.total_aprovado = totais(base).total;
      }
      return base;
    }
    return {
      versao: 3,
      nicho_id: "oficina_mecanica",
      empresa: {
        nome: "Auto Center Silva", telefone: "11988880000", documento: "",
        endereco: "Rua das Oficinas, 100", garantia: "Garantia de 90 dias para os serviços executados.",
        assinatura_email: "Equipe Auto Center Silva", editada: false
      },
      clientes: clientes,
      orcamentos: [
        orc("ORC-0001", "CLI-0001", "oficina_mecanica", { placa: "ABC1D23", marca: "Fiat", modelo: "Uno", ano: "2018", quilometragem: "40000", relato: "Barulho no freio" }, [
          { descricao: "Revisão de freios", categoria: "mecanica", origem: "empresa", quantidade: 1, valor: 250 },
          { descricao: "Pastilha do cliente", categoria: "peca", origem: "cliente", quantidade: 1, valor: 180 }
        ], "concluido", 1),
        orc("ORC-0002", "CLI-0002", "informatica", { equipamento: "Notebook", marca: "Dell", modelo: "Inspiron", numero_serie: "SN100", sistema: "Windows", relato: "Lento" }, [
          { descricao: "Formatação com backup", categoria: "suporte_tecnico", origem: "empresa", quantidade: 1, valor: 180 }
        ], "rascunho", 0),
        orc("ORC-0003", "CLI-0001", "refrigeracao", { aparelho: "Split 12000", marca: "LG", modelo: "Dual", capacidade: "12000 BTU", local_instalacao: "Sala", relato: "Não gela" }, [
          { descricao: "Recarga de gás", categoria: "manutencao_ar", origem: "empresa", quantidade: 1, valor: 220 }
        ], "rascunho", 0),
        orc("ORC-0004", "CLI-0002", "manutencao_predial", { local: "Apartamento 12", tipo_imovel: "Residencial", pavimento: "3", relato: "Tomada sem energia" }, [
          { descricao: "Reparo elétrico", categoria: "eletrica_predial", origem: "empresa", quantidade: 1, valor: 180 }
        ], "rascunho", 0)
      ],
      mensagens: [{ id: "base", nome: "Mensagem base", texto: MENSAGEM_BASE, base: true }],
      catalogo: {}
    };
  }

  function carregar() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var lido = JSON.parse(raw);
        if (lido && lido.versao === 3 && NICHOS[lido.nicho_id]) {
          db = lido;
          return;
        }
      }
    } catch (erro) { /* segue o exemplo */ }
    db = exemplo();
    salvar();
  }
  function salvar() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(db)); } catch (erro) { /* memória */ }
  }
  function catalogoAtual() {
    return (db.catalogo && db.catalogo[db.nicho_id]) || nicho().catalogo;
  }
  function clienteDe(codigo) {
    return db.clientes.filter(function (c) { return c.codigo === codigo; })[0] || null;
  }
  function orcamentoDe(codigo) {
    return db.orcamentos.filter(function (o) { return o.codigo === codigo; })[0] || null;
  }
  function proximo(lista, campo, prefixo) {
    var maior = 0;
    lista.forEach(function (item) {
      var n = parseInt(String(item[campo] || "").split("-")[1], 10);
      if (n > maior) maior = n;
    });
    return prefixo + String(maior + 1).padStart(4, "0");
  }

  function toast(mensagem) {
    var el = $("toast");
    el.textContent = mensagem;
    el.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.hidden = true; }, 3800);
  }

  function aplicarMarca() {
    var n = nicho();
    $("header-empresa-nome").textContent = db.empresa.nome;
    $("header-nicho").textContent = "Serviço Certo · " + n.nome;
    $("ribbon-nicho").textContent = n.nome;
    $("seletor-nicho").value = db.nicho_id;
    $("footer-empresa-info").textContent = db.empresa.nome + " · Sistema de Gestão de Serviços";
    var iniciais = db.empresa.nome.split(/\s+/).slice(0, 2).map(function (p) { return p[0] || ""; }).join("").toUpperCase() || "SC";
    $("header-iniciais").textContent = iniciais;
    var ident = n.campos.filter(function (c) { return c.id === n.identificador; })[0];
    $("busca").placeholder = "Buscar por cliente, telefone, código ou " + (ident ? ident.rotulo.toLowerCase() : "identificador");
  }

  function ir(hash) {
    if (location.hash !== hash) location.hash = hash;
    else render();
  }
  function render() {
    var hash = (location.hash || "#painel").slice(1);
    var partes = hash.split("/");
    var tela = partes[0] || "painel";
    ["painel", "orcamento", "clientes", "receita", "configuracoes", "backup", "documento", "comercial"].forEach(function (id) {
      var el = $("tela-" + id);
      if (el) el.hidden = id !== (tela === "imprimir" || tela === "email" ? "documento" : tela);
    });
    document.querySelectorAll("[data-nav]").forEach(function (link) {
      var atual = link.getAttribute("data-nav") === tela;
      if (atual) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
    aplicarMarca();
    if (tela === "painel") renderPainel();
    else if (tela === "orcamento") renderOrcamento(partes[1] || "novo");
    else if (tela === "clientes") renderClientes();
    else if (tela === "receita") renderReceita();
    else if (tela === "configuracoes") renderConfig();
    else if (tela === "backup") renderBackup();
    else if (tela === "imprimir" || tela === "email") renderDocumento(tela, partes[1]);
    else if (tela !== "comercial") ir("#painel");
  }

  function renderPainel() {
    var q = ($("busca").value || "").trim().toLowerCase();
    var status = $("filtro-select").value;
    var lista = db.orcamentos.filter(function (orc) { return orc.nicho_id === db.nicho_id; });
    var contagem = { rascunho: 0, enviado: 0, aprovado: 0, em_execucao: 0, concluido: 0 };
    lista.forEach(function (orc) { if (contagem[orc.status] != null) contagem[orc.status] += 1; });
    $("cards-status").innerHTML = [
      ["rascunho", "Rascunho"], ["enviado", "Enviado"], ["aprovado", "Aprovado"],
      ["em_execucao", "Em execução"], ["concluido", "Concluído"]
    ].map(function (par) {
      return '<button type="button" class="card p-3 text-left" data-action="filtrar" data-status="' + par[0] + '"><span class="block text-xs text-slate-500">' + par[1] + '</span><strong class="text-2xl">' + contagem[par[0]] + "</strong></button>";
    }).join("");
    var visiveis = lista.filter(function (orc) {
      if (status && orc.status !== status) return false;
      if (!q) return true;
      var cliente = clienteDe(orc.cliente_codigo);
      var bolsa = [orc.codigo, orc.identificador, cliente && cliente.nome, cliente && cliente.telefone, cliente && cliente.codigo].join(" ").toLowerCase();
      return bolsa.indexOf(q) >= 0 || (digits(q).length >= 3 && digits(bolsa).indexOf(digits(q)) >= 0);
    });
    $("contagem-lista").textContent = visiveis.length + " nesta lista.";
    var corpo = visiveis.map(function (orc) {
      var cliente = clienteDe(orc.cliente_codigo);
      return "<tr class='cursor-pointer' data-action='abrir' data-codigo='" + esc(orc.codigo) + "'><td>" + esc(orc.codigo) + "</td><td>" + esc(cliente ? cliente.nome : "") + " " + esc(cliente ? cliente.codigo : "") + "</td><td>" + esc(cliente ? formatPhone(cliente.telefone) : "") + "</td><td>" + esc(orc.identificador) + "</td><td>" + esc(money(totalCobrado(orc))) + "</td><td>" + esc(rotuloStatus(orc.status)) + "</td></tr>";
    }).join("");
    $("tabela-orcamentos-body").innerHTML = corpo || "";
    $("lista-orcamentos-mobile").innerHTML = visiveis.map(function (orc) {
      var cliente = clienteDe(orc.cliente_codigo);
      return '<button type="button" class="w-full text-left p-3 bg-white" data-action="abrir" data-codigo="' + esc(orc.codigo) + '"><strong>' + esc(orc.codigo) + "</strong> · " + esc(cliente ? cliente.nome : "") + "<br><span class='text-sm text-slate-500'>" + esc(orc.identificador) + " · " + esc(money(totalCobrado(orc))) + " · " + esc(rotuloStatus(orc.status)) + "</span></button>";
    }).join("");
    $("lista-orcamentos-vazia").hidden = visiveis.length > 0;
    $("lista-orcamentos-vazia").textContent = "Nenhum orçamento deste nicho nesta lista.";
  }
  function rotuloStatus(status) {
    return { rascunho: "Rascunho", enviado: "Enviado", aprovado: "Aprovado", em_execucao: "Em execução", concluido: "Concluído" }[status] || status;
  }

  function renderOrcamento(codigo) {
    editando = codigo === "novo" ? null : orcamentoDe(codigo);
    if (codigo !== "novo" && !editando) { ir("#painel"); return; }
    var orc = editando;
    var bloqueado = travado(orc);
    $("titulo-orcamento").textContent = orc ? orc.codigo : "Novo orçamento";
    $("badge-status").textContent = orc ? rotuloStatus(orc.status) : "Rascunho";
    $("aviso-travado").hidden = !bloqueado;
    $("aviso-travado").textContent = bloqueado ? "Itens e valores estão travados desde a aprovação." : "";
    preencherClientes(orc ? orc.cliente_codigo : "");
    var cliente = orc ? clienteDe(orc.cliente_codigo) : null;
    $("cliente_nome").value = cliente ? cliente.nome : "";
    $("cliente_telefone").value = cliente ? formatPhone(cliente.telefone) : "";
    $("cliente_cpf").value = cliente && cliente.cpf ? cliente.cpf : "";
    $("cliente_endereco").value = cliente ? cliente.endereco || "" : "";
    renderCampos(orc ? orc.campos : {});
    renderCatalogo();
    $("lista-itens").innerHTML = "";
    (orc && orc.itens.length ? orc.itens : [{ descricao: "", categoria: "servico_geral", origem: "empresa", quantidade: 1, valor: 0 }]).forEach(adicionarLinha);
    $("desconto_tipo").value = orc ? orc.desconto_tipo : "nenhum";
    $("desconto_numero").value = orc && orc.desconto_numero ? String(orc.desconto_numero).replace(".", ",") : "";
    $("garantia").value = orc ? orc.garantia : db.empresa.garantia;
    ["cliente_nome", "cliente_telefone", "cliente_cpf", "cliente_endereco", "desconto_tipo", "desconto_numero", "garantia", "cliente_codigo", "catalogo", "lote"].forEach(function (id) {
      var el = $(id);
      if (el) el.disabled = bloqueado;
    });
    $("btn-adicionar").disabled = bloqueado;
    $("btn-lote").disabled = bloqueado;
    $("btn-catalogo").disabled = bloqueado;
    $("btn-salvar").hidden = bloqueado;
    $("btn-enviar").hidden = bloqueado;
    $("btn-aprovar").hidden = bloqueado;
    $("btn-execucao").hidden = !orc || orc.status !== "aprovado";
    $("btn-concluir").hidden = !orc || (orc.status !== "aprovado" && orc.status !== "em_execucao");
    $("link-mensagem").hidden = !orc;
    $("link-imprimir").hidden = !orc;
    $("link-email").hidden = !orc;
    if (orc) {
      $("link-mensagem").href = "#mensagem";
      $("link-imprimir").href = "#imprimir/" + orc.codigo;
      $("link-email").href = "#email/" + orc.codigo;
    }
    recalc();
  }

  function preencherClientes(selecionado) {
    var html = '<option value="">Novo cliente</option>';
    db.clientes.forEach(function (c) {
      html += '<option value="' + esc(c.codigo) + '"' + (c.codigo === selecionado ? " selected" : "") + ">" + esc(c.codigo + " · " + c.nome) + "</option>";
    });
    $("cliente_codigo").innerHTML = html;
  }
  function renderCampos(valores) {
    $("campos-nicho").innerHTML = nicho().campos.map(function (campo) {
      var valor = esc(valores[campo.id] || "");
      var obrig = campo.obrigatorio ? " *" : "";
      if (campo.longo) {
        return '<label class="block text-sm font-semibold sm:col-span-2">' + esc(campo.rotulo) + obrig + '<textarea class="field mt-1" data-campo="' + campo.id + '" maxlength="800">' + valor + "</textarea></label>";
      }
      return '<label class="block text-sm font-semibold">' + esc(campo.rotulo) + obrig + '<input class="field mt-1" data-campo="' + campo.id + '" value="' + valor + '" maxlength="80"></label>';
    }).join("");
    if (travado(editando)) {
      $("campos-nicho").querySelectorAll("input,textarea").forEach(function (el) { el.disabled = true; });
    }
  }
  function renderCatalogo() {
    $("catalogo").innerHTML = catalogoAtual().map(function (item, i) {
      return '<option value="' + i + '">' + esc(item.nome) + " · " + esc(money(item.valor)) + "</option>";
    }).join("");
  }
  function opcoesCategoria(selecionada) {
    return nicho().categorias.map(function (cat) {
      return '<option value="' + esc(cat.id) + '"' + (cat.id === selecionada ? " selected" : "") + ">" + esc(cat.rotulo) + "</option>";
    }).join("");
  }
  function adicionarLinha(dados) {
    dados = dados || { descricao: "", categoria: "servico_geral", origem: "empresa", quantidade: 1, valor: 0 };
    var row = document.createElement("div");
    row.className = "grid gap-2 border border-slate-200 rounded-lg p-3";
    row.setAttribute("data-item", "");
    row.innerHTML = '<input class="field" data-k="descricao" placeholder="Descrição" value="' + esc(dados.descricao) + '">' +
      '<div class="grid sm:grid-cols-4 gap-2"><select class="field" data-k="categoria">' + opcoesCategoria(dados.categoria) + '</select>' +
      '<select class="field" data-k="origem"><option value="empresa"' + (dados.origem !== "cliente" ? " selected" : "") + '>A empresa cobra</option><option value="cliente"' + (dados.origem === "cliente" ? " selected" : "") + '>Cliente compra por fora</option></select>' +
      '<input class="field" data-k="quantidade" value="' + esc(dados.quantidade || 1) + '">' +
      '<input class="field" data-k="valor" value="' + esc(dados.valor || 0) + '"></div>' +
      '<div class="flex justify-between text-sm"><span data-sub></span><button type="button" class="text-rose-700" data-action="remover-item">Tirar</button></div>';
    if (travado(editando)) row.querySelectorAll("input,select,button").forEach(function (el) { el.disabled = true; });
    $("lista-itens").appendChild(row);
    recalc();
  }
  function lerItens() {
    return Array.prototype.map.call(document.querySelectorAll("#lista-itens [data-item]"), function (row) {
      return {
        descricao: row.querySelector("[data-k=descricao]").value.trim(),
        categoria: row.querySelector("[data-k=categoria]").value,
        origem: row.querySelector("[data-k=origem]").value,
        quantidade: parseMoney(row.querySelector("[data-k=quantidade]").value) || 1,
        valor: parseMoney(row.querySelector("[data-k=valor]").value)
      };
    });
  }
  function lerCampos() {
    var saida = {};
    $("campos-nicho").querySelectorAll("[data-campo]").forEach(function (el) { saida[el.getAttribute("data-campo")] = el.value.trim(); });
    return saida;
  }
  function recalc() {
    var falso = {
      itens: document.getElementById("lista-itens") ? lerItens() : [],
      desconto_tipo: $("desconto_tipo").value,
      desconto_numero: parseMoney($("desconto_numero").value)
    };
    document.querySelectorAll("#lista-itens [data-item]").forEach(function (row, i) {
      var item = falso.itens[i];
      row.querySelector("[data-sub]").textContent = item.origem === "cliente" ? "Fora do total" : money(linhaValor(item));
    });
    var t = totais(falso);
    $("subtotal").textContent = money(t.subtotal);
    $("desconto_view").textContent = money(t.desconto);
    $("valor_total").textContent = money(t.total);
  }

  function garantirCliente() {
    var nome = $("cliente_nome").value.trim();
    var telefone = digits($("cliente_telefone").value);
    if (nome.length < 2) return { erro: "Informe o nome do cliente." };
    if (telefone.length < 10) return { erro: "Informe um telefone." };
    var cpf = digits($("cliente_cpf").value);
    if (cpf && cpf.length !== 11) return { erro: "CPF inválido. Deixe em branco se não quiser informar." };
    var codigo = $("cliente_codigo").value;
    var cliente = codigo ? clienteDe(codigo) : null;
    if (!cliente) {
      cliente = { codigo: proximo(db.clientes, "codigo", "CLI-"), nome: "", telefone: "", cpf: "", endereco: "" };
      db.clientes.push(cliente);
    }
    cliente.nome = nome;
    cliente.telefone = telefone;
    cliente.cpf = cpf;
    cliente.endereco = $("cliente_endereco").value.trim();
    return { cliente: cliente };
  }

  function salvarOrcamento(status) {
    if (travado(editando)) return;
    var pessoa = garantirCliente();
    if (pessoa.erro) { toast(pessoa.erro); return; }
    var campos = lerCampos();
    var ident = nicho().identificador;
    if (!(campos[ident] || "").trim()) { toast("Informe " + nicho().campos.filter(function (c) { return c.id === ident; })[0].rotulo + "."); return; }
    var itens = lerItens().filter(function (item) { return item.descricao; });
    if (!itens.length) { toast("Informe ao menos um item."); return; }
    var orc = editando || {
      codigo: proximo(db.orcamentos, "codigo", "ORC-"),
      criado_em: hojeISO(), aprovado_em: null, cobrado_em: null, aprovacao: null, total_aprovado: null, imagem: null
    };
    orc.cliente_codigo = pessoa.cliente.codigo;
    orc.nicho_id = db.nicho_id;
    orc.status = (status === "rascunho" && orc.status === "enviado") ? "enviado" : (status || orc.status || "rascunho");
    orc.campos = campos;
    orc.identificador = campos[ident];
    orc.itens = itens;
    orc.desconto_tipo = $("desconto_tipo").value;
    orc.desconto_numero = parseMoney($("desconto_numero").value);
    orc.garantia = $("garantia").value.trim() || db.empresa.garantia;
    if (!editando) db.orcamentos.push(orc);
    editando = orc;
    salvar();
    toast(status === "enviado" ? "Marcado como enviado. O orçamento continua editável." : "Orçamento salvo.");
    ir("#orcamento/" + orc.codigo);
  }

  function abrirMensagem() {
    if (!editando) return;
    var select = $("mensagem_modelo");
    select.innerHTML = db.mensagens.map(function (m) {
      return '<option value="' + esc(m.id) + '">' + esc(m.nome) + "</option>";
    }).join("");
    $("mensagem_final").value = renderMensagem(db.mensagens[0]);
    $("modal-mensagem").hidden = false;
    atualizarLinkMensagem();
  }
  function renderMensagem(modelo) {
    var orc = editando;
    var cliente = clienteDe(orc.cliente_codigo);
    var t = totais(orc);
    var itens = (orc.itens || []).filter(function (item) { return item.descricao; }).map(function (item) {
      var valor = item.origem === "cliente" ? "por conta do cliente" : money(linhaValor(item));
      return "- " + item.descricao + " · " + item.quantidade + " · " + valor;
    }).join("\n");
    var mapa = {
      "{{cliente_nome}}": cliente ? cliente.nome : "",
      "{{cliente_telefone}}": cliente ? formatPhone(cliente.telefone) : "",
      "{{orcamento_codigo}}": orc.codigo,
      "{{total}}": money(t.total),
      "{{itens}}": itens,
      "{{garantia}}": orc.garantia,
      "{{empresa_nome}}": db.empresa.nome,
      "{{empresa_telefone}}": formatPhone(db.empresa.telefone),
      "{{identificador}}": orc.identificador
    };
    var texto = modelo.texto;
    Object.keys(mapa).forEach(function (chave) { texto = texto.split(chave).join(mapa[chave]); });
    return texto;
  }
  function atualizarLinkMensagem() {
    var cliente = clienteDe(editando.cliente_codigo);
    var fone = digits(cliente ? cliente.telefone : "");
    $("link-whatsapp").href = "https://wa.me/" + fone + "?text=" + encodeURIComponent($("mensagem_final").value);
  }

  function aprovar() {
    if (!editando || travado(editando)) return;
    var tipo = document.querySelector('input[name="aprovacao_tipo"]:checked').value;
    if (tipo !== "sem_evidencia" && !arquivoAprovacao) { toast("Esta opção precisa de uma imagem ou PDF."); return; }
    var agora = hojeISO();
    editando.status = "aprovado";
    editando.aprovado_em = agora;
    editando.total_aprovado = totais(editando).total;
    editando.aprovacao = {
      tipo: tipo,
      nome: arquivoAprovacao ? arquivoAprovacao.nome : "",
      dados: arquivoAprovacao ? arquivoAprovacao.dados : "",
      quando: agora
    };
    arquivoAprovacao = null;
    salvar();
    $("modal-aprovacao").hidden = true;
    toast("Aprovação registrada. Itens e valores foram travados.");
    render();
  }

  function renderReceita() {
    var modo = $("receita_modo").value;
    var lista = db.orcamentos.filter(function (orc) {
      return orc.nicho_id === db.nicho_id && orc.status === "concluido" && orc.cobrado_em;
    });
    var agora = new Date();
    var inicio = new Date(agora);
    inicio.setDate(agora.getDate() - ((agora.getDay() + 6) % 7));
    var fim = new Date(inicio); fim.setDate(inicio.getDate() + 6);
    var ano = Number($("receita_ano").value) || agora.getFullYear();
    var meses = Array.prototype.map.call(document.querySelectorAll("[data-mes]:checked"), function (el) { return Number(el.getAttribute("data-mes")); });
    var filtrados = lista.filter(function (orc) {
      var dia = diaDe(orc.cobrado_em);
      if (modo === "semana") return dia >= iso(inicio) && dia <= iso(fim);
      if (modo === "ano") return dia.slice(0, 4) === String(ano);
      if (!meses.length) return false;
      return dia.slice(0, 4) === String(ano) && meses.indexOf(Number(dia.slice(5, 7))) >= 0;
    });
    var soma = filtrados.reduce(function (s, orc) { return s + totalCobrado(orc); }, 0);
    $("receita_total").textContent = money(soma);
    $("receita_periodo").textContent = modo === "semana"
      ? "Semana de " + formatDia(iso(inicio)) + " a " + formatDia(iso(fim)) + "."
      : (modo === "ano" ? "Ano " + ano + "." : (meses.length ? "Meses selecionados de " + ano + "." : "Selecione ao menos um mês."));
    $("receita_lista").innerHTML = filtrados.map(function (orc) {
      var cliente = clienteDe(orc.cliente_codigo);
      return "<li>" + esc(orc.codigo) + " · " + esc(cliente ? cliente.nome : "") + " · " + esc(formatDia(orc.cobrado_em)) + " · " + esc(money(totalCobrado(orc))) + "</li>";
    }).join("") || "<li>Nenhum orçamento concluído neste período.</li>";
  }
  function iso(data) {
    return data.getFullYear() + "-" + String(data.getMonth() + 1).padStart(2, "0") + "-" + String(data.getDate()).padStart(2, "0");
  }

  function renderClientes() {
    var q = ($("busca_clientes").value || "").trim().toLowerCase();
    var lista = db.clientes.filter(function (c) {
      if (!q) return true;
      return (c.nome + " " + c.codigo + " " + c.telefone).toLowerCase().indexOf(q) >= 0 || digits(c.telefone).indexOf(digits(q)) >= 0;
    });
    $("lista_clientes").innerHTML = lista.map(function (c) {
      return "<tr><td>" + esc(c.codigo) + "</td><td>" + esc(c.nome) + "</td><td>" + esc(formatPhone(c.telefone)) + "</td><td>" + esc(c.cpf || "Não informado") + "</td></tr>";
    }).join("");
  }
  function renderConfig() {
    $("cfg_nome").value = db.empresa.nome;
    $("cfg_telefone").value = formatPhone(db.empresa.telefone);
    $("cfg_documento").value = db.empresa.documento || "";
    $("cfg_endereco").value = db.empresa.endereco;
    $("cfg_garantia").value = db.empresa.garantia;
    $("cfg_assinatura").value = db.empresa.assinatura_email || "";
    $("cfg_catalogo").innerHTML = catalogoAtual().map(function (item, i) {
      return "<li class='flex justify-between gap-3 py-1'><span>" + esc(item.nome) + "</span><input class='field !w-28' data-cat='" + i + "' value='" + esc(String(item.valor).replace(".", ",")) + "'></li>";
    }).join("");
    $("cfg_variantes").innerHTML = db.mensagens.map(function (m) {
      return "<li>" + esc(m.nome) + (m.base ? " (base)" : "") + "</li>";
    }).join("");
  }
  function renderBackup() {
    $("backup_json").value = JSON.stringify(db, null, 2);
  }
  function renderDocumento(tipo, codigo) {
    var orc = orcamentoDe(codigo);
    if (!orc) { ir("#painel"); return; }
    editando = orc;
    var cliente = clienteDe(orc.cliente_codigo);
    var t = totais(orc);
    $("doc_titulo").textContent = tipo === "email" ? "Prévia de e-mail" : "Impressão";
    var imagem = orc.imagem;
    var perfil = NICHOS[orc.nicho_id] || nicho();
    var estilo = "";
    var classe = "";
    if (imagem && imagem.dados) {
      if (imagem.modo === "marca_dagua") {
        classe = "folha-agua";
        estilo = "left:" + imagem.x + "%;top:" + imagem.y + "%;width:" + imagem.largura + "%;opacity:" + (imagem.opacidade / 100) + ";";
      } else {
        classe = "folha-imagem";
        estilo = "width:" + imagem.largura + "%;";
      }
    }
    var campos = perfil.campos.map(function (campo) {
      return "<div><dt class='text-slate-500'>" + esc(campo.rotulo) + "</dt><dd class='m-0 font-semibold'>" + esc(orc.campos[campo.id] || "—") + "</dd></div>";
    }).join("");
    var linhas = (orc.itens || []).map(function (item) {
      var cobranca = item.origem === "cliente" ? "Cliente compra por fora" : money(linhaValor(item));
      return "<tr><td>" + esc(item.descricao) + "</td><td>" + esc(item.quantidade) + "</td><td>" + esc(cobranca) + "</td></tr>";
    }).join("");
    $("doc_folha").innerHTML = (imagem && imagem.dados ? '<img class="' + classe + '" style="' + estilo + '" alt="" src="' + imagem.dados + '">' : "") +
      '<div class="folha-texto"><h1 class="text-2xl m-0">' + esc(db.empresa.nome) + "</h1><p>" + esc(db.empresa.endereco) + " · " + esc(formatPhone(db.empresa.telefone)) + "</p>" +
      "<p>Orçamento " + esc(orc.codigo) + " · " + esc(cliente ? cliente.nome : "") + " · " + esc(cliente ? formatPhone(cliente.telefone) : "") + "</p>" +
      '<dl class="grid sm:grid-cols-2 gap-2 text-sm">' + campos + "</dl>" +
      '<table class="w-full text-sm mt-3"><thead><tr><th>Item</th><th>Qtd</th><th>Cobrança</th></tr></thead><tbody>' + linhas + "</tbody></table>" +
      "<p class='font-bold mt-3'>Total " + esc(money(orc.total_aprovado != null ? orc.total_aprovado : t.total)) + "</p><p>" + esc(orc.garantia) + "</p>" +
      (tipo === "email" && db.empresa.assinatura_email ? "<p>" + esc(db.empresa.assinatura_email) + "</p>" : "") +
      "<p class='text-xs text-slate-500 mt-6'>Desenvolvido por Luan Silva</p></div>";
    $("doc_modo").value = imagem ? imagem.modo : "fluxo";
    $("doc_x").value = imagem ? imagem.x : 70;
    $("doc_y").value = imagem ? imagem.y : 8;
    $("doc_largura").value = imagem ? imagem.largura : 30;
    $("doc_opacidade").value = imagem ? imagem.opacidade : 40;
    $("doc_voltar").href = "#orcamento/" + orc.codigo;
    var corpo = renderMensagem(db.mensagens[0]) + (db.empresa.assinatura_email ? "\n\n" + db.empresa.assinatura_email : "");
    $("doc_mailto").href = "mailto:?subject=" + encodeURIComponent("Orçamento " + orc.codigo) + "&body=" + encodeURIComponent(corpo.slice(0, 1500));
    $("doc_mailto").hidden = tipo !== "email";
  }

  function csvClientes() {
    var linhas = ["Código;Nome;Telefone;CPF;Endereço"];
    db.clientes.forEach(function (c) {
      linhas.push([c.codigo, c.nome, c.telefone, c.cpf || "", c.endereco || ""].join(";"));
    });
    baixar("clientes.csv", linhas.join("\n"), "text/csv");
  }
  function baixar(nome, texto, tipo) {
    var blob = new Blob([texto], { type: tipo + ";charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = nome; a.click();
    URL.revokeObjectURL(url);
  }
  function importarCsv(texto) {
    var linhas = texto.split(/\r?\n/).filter(Boolean);
    if (linhas.length < 2) { toast("A planilha não tem linhas."); return; }
    var gravados = 0;
    linhas.slice(1).forEach(function (linha) {
      var col = linha.split(";");
      var nome = (col[1] || "").trim();
      var telefone = digits(col[2] || "");
      if (nome.length < 2 || telefone.length < 10) return;
      var codigo = (col[0] || "").trim();
      if (codigo && clienteDe(codigo)) return;
      db.clientes.push({
        codigo: codigo || proximo(db.clientes, "codigo", "CLI-"),
        nome: nome, telefone: telefone, cpf: digits(col[3] || ""), endereco: (col[4] || "").trim()
      });
      gravados += 1;
    });
    salvar();
    toast(gravados + " cliente(s) importado(s) da planilha.");
    renderClientes();
  }

  function onClick(evento) {
    var alvo = evento.target.closest("[data-action]");
    if (!alvo) return;
    var acao = alvo.getAttribute("data-action");
    if (acao === "abrir") ir("#orcamento/" + alvo.getAttribute("data-codigo"));
    if (acao === "filtrar") { $("filtro-select").value = alvo.getAttribute("data-status"); renderPainel(); }
    if (acao === "adicionar") adicionarLinha();
    if (acao === "lote") {
      var n = Math.max(1, Math.min(30, parseInt($("lote").value, 10) || 1));
      for (var i = 0; i < n; i += 1) adicionarLinha();
    }
    if (acao === "catalogo") {
      var item = catalogoAtual()[Number($("catalogo").value)] || catalogoAtual()[0];
      if (item) adicionarLinha({ descricao: item.nome, categoria: item.categoria, origem: "empresa", quantidade: 1, valor: item.valor });
    }
    if (acao === "remover-item") { alvo.closest("[data-item]").remove(); recalc(); }
    if (acao === "salvar") salvarOrcamento("rascunho");
    if (acao === "enviar") salvarOrcamento("enviado");
    if (acao === "mensagem") abrirMensagem();
    if (acao === "aprovar-abrir") { arquivoAprovacao = null; $("modal-aprovacao").hidden = false; }
    if (acao === "fechar") alvo.closest(".modal").hidden = true;
    if (acao === "aprovar") aprovar();
    if (acao === "execucao" && editando) { editando.status = "em_execucao"; salvar(); render(); }
    if (acao === "concluir" && editando) {
      editando.status = "concluido";
      if (!editando.cobrado_em) editando.cobrado_em = hojeISO();
      salvar(); toast("Atendimento concluído."); render();
    }
    if (acao === "copiar") {
      navigator.clipboard.writeText($("mensagem_final").value).then(function () { toast("Texto copiado."); }, function () { toast("Selecione o texto e copie."); });
    }
    if (acao === "nova-variante") {
      var nome = ($("variante_nome").value || "").trim();
      if (nome.length < 2) { toast("Dê um nome à variante."); return; }
      db.mensagens.push({ id: "m" + Date.now(), nome: nome, texto: $("mensagem_final").value, base: false });
      salvar(); abrirMensagem(); toast("Variante criada.");
    }
    if (acao === "restaurar" || acao === "restaurar-exemplo") {
      db = exemplo(); salvar(); toast("Dados de exemplo restaurados."); ir("#painel");
    }
    if (acao === "exportar-json") baixar("servicocerto-demo.json", JSON.stringify(db, null, 2), "application/json");
    if (acao === "exportar-csv") csvClientes();
    if (acao === "imprimir") window.print();
    if (acao === "salvar-doc" && editando) {
      editando.imagem = editando.imagem || { dados: "", modo: "fluxo", x: 70, y: 8, largura: 30, opacidade: 40 };
      editando.imagem.modo = $("doc_modo").value;
      editando.imagem.x = Number($("doc_x").value) || 0;
      editando.imagem.y = Number($("doc_y").value) || 0;
      editando.imagem.largura = Number($("doc_largura").value) || 30;
      editando.imagem.opacidade = Number($("doc_opacidade").value) || 40;
      salvar();
      render();
    }
  }

  function ligar() {
    document.body.addEventListener("click", onClick);
    document.body.addEventListener("input", function (evento) {
      if (evento.target.closest("#lista-itens") || evento.target.id === "desconto_numero" || evento.target.id === "desconto_tipo") recalc();
      if (evento.target.id === "mensagem_final") atualizarLinkMensagem();
      if (evento.target.id === "busca") renderPainel();
      if (evento.target.id === "busca_clientes") renderClientes();
    });
    $("seletor-nicho").addEventListener("change", function () {
      db.nicho_id = $("seletor-nicho").value;
      if (!db.empresa.editada) {
        db.empresa.nome = nicho().empresa;
        db.empresa.endereco = nicho().endereco;
        db.empresa.assinatura_email = "Equipe " + nicho().empresa;
      }
      salvar();
      ir("#painel");
      toast("Nicho ativo: " + nicho().nome + ".");
    });
    $("cliente_codigo").addEventListener("change", function () {
      var cliente = clienteDe($("cliente_codigo").value);
      if (!cliente) return;
      $("cliente_nome").value = cliente.nome;
      $("cliente_telefone").value = formatPhone(cliente.telefone);
      $("cliente_cpf").value = cliente.cpf || "";
      $("cliente_endereco").value = cliente.endereco || "";
    });
    $("mensagem_modelo").addEventListener("change", function () {
      var modelo = db.mensagens.filter(function (m) { return m.id === $("mensagem_modelo").value; })[0];
      if (modelo && editando) { $("mensagem_final").value = renderMensagem(modelo); atualizarLinkMensagem(); }
    });
    $("aprovacao_arquivo").addEventListener("change", function () {
      var arquivo = $("aprovacao_arquivo").files[0];
      if (!arquivo) { arquivoAprovacao = null; return; }
      if (arquivo.size > 1500000) { toast("Use um anexo de até 1,5 MB nesta demonstração."); return; }
      var leitor = new FileReader();
      leitor.onload = function () { arquivoAprovacao = { nome: arquivo.name, dados: String(leitor.result || "") }; };
      leitor.readAsDataURL(arquivo);
    });
    $("doc_arquivo").addEventListener("change", function () {
      var arquivo = $("doc_arquivo").files[0];
      if (!arquivo || !editando) return;
      var leitor = new FileReader();
      leitor.onload = function () {
        editando.imagem = { dados: String(leitor.result || ""), modo: $("doc_modo").value, x: 70, y: 8, largura: 30, opacidade: 40 };
        salvar(); render();
      };
      leitor.readAsDataURL(arquivo);
    });
    $("form-config").addEventListener("submit", function (evento) {
      evento.preventDefault();
      db.empresa.nome = $("cfg_nome").value.trim() || db.empresa.nome;
      db.empresa.telefone = digits($("cfg_telefone").value);
      db.empresa.documento = $("cfg_documento").value.trim();
      db.empresa.endereco = $("cfg_endereco").value.trim();
      db.empresa.garantia = $("cfg_garantia").value.trim();
      db.empresa.assinatura_email = $("cfg_assinatura").value.trim();
      db.empresa.editada = true;
      var lista = catalogoAtual().map(function (item, i) {
        var campo = document.querySelector("[data-cat='" + i + "']");
        return { nome: item.nome, categoria: item.categoria, valor: campo ? parseMoney(campo.value) : item.valor };
      });
      db.catalogo[db.nicho_id] = lista;
      salvar(); aplicarMarca(); toast("Configurações salvas.");
    });
    $("form-variante").addEventListener("submit", function (evento) {
      evento.preventDefault();
      var nome = $("cfg_variante_nome").value.trim();
      var texto = $("cfg_variante_texto").value.trim();
      if (nome.length < 2 || texto.length < 2) { toast("Informe nome e texto da variante."); return; }
      db.mensagens.push({ id: "m" + Date.now(), nome: nome, texto: texto, base: false });
      salvar(); renderConfig(); toast("Variante salva.");
    });
    $("importar_json").addEventListener("change", function () {
      var arquivo = $("importar_json").files[0];
      if (!arquivo) return;
      var leitor = new FileReader();
      leitor.onload = function () {
        try {
          var lido = JSON.parse(String(leitor.result || ""));
          if (!lido || lido.versao !== 3) throw new Error("formato");
          db = lido; salvar(); toast("Backup da demonstração restaurado."); ir("#painel");
        } catch (erro) { toast("Esse JSON não é um backup desta demonstração."); }
      };
      leitor.readAsText(arquivo);
    });
    $("importar_csv").addEventListener("change", function () {
      var arquivo = $("importar_csv").files[0];
      if (!arquivo) return;
      var leitor = new FileReader();
      leitor.onload = function () { importarCsv(String(leitor.result || "")); };
      leitor.readAsText(arquivo);
    });
    var meses = "";
    for (var m = 1; m <= 12; m += 1) meses += '<label class="text-sm"><input type="checkbox" data-mes="' + m + '"> ' + m + "</label>";
    $("receita_meses").innerHTML = meses;
    $("receita_ano").value = String(new Date().getFullYear());
    $("receita_modo").addEventListener("change", renderReceita);
    $("receita_ano").addEventListener("change", renderReceita);
    document.querySelectorAll("[data-mes]").forEach(function (el) { el.addEventListener("change", renderReceita); });
    $("filtro-select").addEventListener("change", renderPainel);
    $("btn-contato").href = "https://api.whatsapp.com/send?text=" + encodeURIComponent(TEXTO_CONTATO);
    window.addEventListener("hashchange", render);
    var opcoes = "";
    Object.keys(NICHOS).forEach(function (id) { opcoes += '<option value="' + id + '">' + esc(NICHOS[id].nome) + "</option>"; });
    $("seletor-nicho").innerHTML = opcoes;
  }

  carregar();
  ligar();
  render();
})();
