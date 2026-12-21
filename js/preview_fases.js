(function () {
  "use strict";

  var STORAGE_PREVIEW = "servicocerto.demo.preview.v1";

  function $(id) {
    return document.getElementById(id);
  }

  function esc(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function toast(msg) {
    var el = $("toast");
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(function () {
      el.hidden = true;
    }, 3200);
  }

  function estadoInicial() {
    return {
      chaves: [
        { codigo: "SC7K-92M4", usada: false },
        { codigo: "SC3P-81X9", usada: true },
        { codigo: "SC5R-44L2", usada: false },
        { codigo: "SC9T-18Q6", usada: false },
        { codigo: "SC2W-67N5", usada: false },
        { codigo: "SC8V-53J1", usada: false }
      ],
      tentativasLogin: 0,
      bloqueadoLogin: false,
      pausaRecuperacao: 0,
      usuarioAtivoId: "u-dono",
      perfis: [
        { id: "dono", nome: "Dono (Raiz)", nivel: 100, podeDelegar: true },
        { id: "adm", nome: "Administrador (ADM)", nivel: 80, podeDelegar: true },
        { id: "gerente", nome: "Gerente", nivel: 60, podeDelegar: true },
        { id: "supervisor", nome: "Supervisor / Coordenador", nivel: 50, podeDelegar: false },
        { id: "atendimento", nome: "Atendimento", nivel: 30, podeDelegar: false },
        { id: "tecnico", nome: "Técnico", nivel: 20, podeDelegar: false },
        { id: "consulta", nome: "Consulta", nivel: 10, podeDelegar: false }
      ],
      usuarios: [
        { id: "u-dono", nome_exibicao: "Carlos Silva", username: "carlos.silva", perfil_id: "dono", status: "ativo", motivo_bloqueio: "", data_bloqueio: "", data_retorno: "" },
        { id: "u-adm1", nome_exibicao: "Mariana Costa", username: "mariana.costa", perfil_id: "adm", status: "ativo", motivo_bloqueio: "", data_bloqueio: "", data_retorno: "" },
        { id: "u-adm2", nome_exibicao: "Rafael Souza", username: "rafael.souza", perfil_id: "adm", status: "ativo", motivo_bloqueio: "", data_bloqueio: "", data_retorno: "" },
        { id: "u-ger", nome_exibicao: "Fernanda Lima", username: "fernanda.lima", perfil_id: "gerente", status: "ativo", motivo_bloqueio: "", data_bloqueio: "", data_retorno: "" },
        { id: "u-tec", nome_exibicao: "João Pereira", username: "joao.pereira", perfil_id: "tecnico", status: "bloqueado", motivo_bloqueio: "Férias programadas", data_bloqueio: "2026-12-20", data_retorno: "2027-01-05" },
        { id: "u-atd", nome_exibicao: "Ana Paula", username: "ana.paula", perfil_id: "atendimento", status: "transferido", motivo_bloqueio: "Transferida para Unidade Centro", data_bloqueio: "", data_retorno: "" }
      ],
      auditoria: [
        { data: "2026-12-20 09:15", ator: "carlos.silva", acao: "Criou perfil Supervisor / Coordenador" },
        { data: "2026-12-20 10:02", ator: "fernanda.lima", acao: "Agendou bloqueio de joao.pereira (20/12 a 05/01)" },
        { data: "2026-12-20 11:40", ator: "mariana.costa", acao: "Aprovou OS-0001 (sem evidência)" }
      ],
      lojas: [
        {
          id: "loja-matriz",
          nome: "Unidade Matriz",
          endereco: "Av. Brasil, 1200 — Centro",
          contatos: [
            { tipo: "Telefone", valor: "(11) 3333-1000" },
            { tipo: "WhatsApp", valor: "(11) 99999-1000" },
            { tipo: "E-mail", valor: "matriz@servicocerto.exemplo" }
          ],
          capacidades: ["Revisão básica", "Troca de óleo e filtros", "Alinhamento e balanceamento", "Freios e suspensão", "Diagnóstico eletrônico"]
        },
        {
          id: "loja-sul",
          nome: "Unidade Zona Sul",
          endereco: "Rua das Flores, 450 — Vila Nova",
          contatos: [
            { tipo: "Telegram", valor: "@unidade_sul_sc" },
            { tipo: "Outros (Rádio)", valor: "Canal 4 · Ramal 202" }
          ],
          capacidades: ["Revisão básica", "Troca de óleo e filtros"]
        }
      ],
      osMeta: {
        "ORC-0001": { codigo_os: "OS-0001", sla: "verde", transf: null, loja_executora: "Unidade Matriz", itens_executados: [true, false], adicionais: [] },
        "ORC-0002": { codigo_os: "OS-0002", sla: "amarelo", transf: "ok", loja_executora: "Unidade Matriz", itens_executados: [false], adicionais: [{ desc: "Higienização adicional", valor: "R$ 90,00", aprovado: false }] },
        "ORC-0003": { codigo_os: "OS-0003", sla: "vermelho", transf: "fora", loja_executora: "Unidade Zona Sul", itens_executados: [true], adicionais: [] }
      },
      camposPersonalizados: {
        "Clientes": [{ nome: "Como conheceu a loja?", tipo: "texto" }],
        "Dados do Bem / Atendimento": [{ nome: "Foto da avaria na entrada", tipo: "anexo" }],
        "OS": [{ nome: "Prioridade interna", tipo: "selecao" }],
        "Aprovação / Execução": [{ nome: "Checklist final assinado", tipo: "anexo" }]
      }
    };
  }

  var state = (function () {
    try {
      var raw = localStorage.getItem(STORAGE_PREVIEW);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return estadoInicial();
  })();

  function salvarState() {
    try {
      localStorage.setItem(STORAGE_PREVIEW, JSON.stringify(state));
    } catch (e) {}
  }

  function perfilPorId(id) {
    return state.perfis.filter(function (p) { return p.id === id; })[0] || state.perfis[state.perfis.length - 1];
  }

  function usuarioAtivo() {
    return state.usuarios.filter(function (u) { return u.id === state.usuarioAtivoId; })[0] || state.usuarios[0];
  }

  function podeAlterar(ator, alvo) {
    if (!ator || !alvo) return false;
    if (ator.id === alvo.id) return false;
    var pAtor = perfilPorId(ator.perfil_id);
    var pAlvo = perfilPorId(alvo.perfil_id);
    if (pAtor.id === "dono") return pAlvo.id !== "dono";
    return pAtor.nivel > pAlvo.nivel;
  }

  function renderSeguranca() {
    var el = $("conteudo-seguranca");
    if (!el) return;
    var chavesHtml = state.chaves.map(function (c, idx) {
      return '<div class="chave-descartavel ' + (c.usada ? "usada" : "") + '">' +
        '<div>' + esc(c.codigo) + '</div>' +
        '<button type="button" class="text-[11px] underline mt-1 bg-transparent border-0 cursor-pointer" data-action="usar-chave" data-idx="' + idx + '">' +
        (c.usada ? "Usada" : "Simular uso") + "</button></div>";
    }).join("");

    el.innerHTML =
      '<div class="grid md:grid-cols-2 gap-4">' +
        '<div class="card p-4 sm:p-5">' +
          '<h2 class="text-base font-bold m-0">Login, Sessão e Bloqueio (Fases 7 e 8)</h2>' +
          '<p class="text-xs text-slate-600 mt-1">Sessão com cookie <code>HttpOnly</code> / <code>SameSite</code>, opção <strong>Manter logado</strong> (14 dias ou 8h) e bloqueio após 3 senhas incorretas.</p>' +
          '<div class="mt-3 p-3 rounded-lg bg-slate-50 border border-slate-200 text-sm">' +
            '<p class="m-0">Estado simulado: <strong>' + (state.bloqueadoLogin ? "BLOQUEADO (3 erros)" : "Liberado (" + state.tentativasLogin + "/3 erros)") + "</strong></p>" +
            '<div class="flex flex-wrap gap-2 mt-2">' +
              '<button type="button" class="btn btn-secondary btn-sm" data-action="simular-erro-login">Simular senha incorreta</button>' +
              '<button type="button" class="btn btn-secondary btn-sm" data-action="resetar-login">Desbloquear (simulado)</button>' +
            '</div>' +
          '</div>' +
          '<p class="text-xs text-slate-500 mt-3 m-0">ID da instalação: <code>INST-DEMO-2026-0001</code> · Chave de suporte Ed25519 (privada apenas em <code>desbloqueio/</code>).</p>' +
        '</div>' +
        '<div class="card p-4 sm:p-5">' +
          '<h2 class="text-base font-bold m-0">Recuperação 100% Offline (Sem SMTP)</h2>' +
          '<p class="text-xs text-slate-600 mt-1">6 chaves descartáveis (qualquer ordem; só a usada deixa de valer) + pergunta de segurança. Pausa progressiva após 3 erros: 10 min → 30 min → 1 hora.</p>' +
          '<div class="grid grid-cols-3 gap-2 mt-3">' + chavesHtml + '</div>' +
          '<div class="mt-3 flex flex-wrap gap-2">' +
            '<button type="button" class="btn btn-secondary btn-sm" data-action="regerar-chaves">Regerar 6 chaves</button>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  function renderEquipeLojas() {
    var el = $("conteudo-equipe-lojas");
    if (!el) return;
    var ator = usuarioAtivo();
    var pAtor = perfilPorId(ator.perfil_id);

    var selectAtor = state.usuarios.map(function (u) {
      var p = perfilPorId(u.perfil_id);
      return '<option value="' + esc(u.id) + '"' + (u.id === ator.id ? " selected" : "") + ">" +
        esc(u.nome_exibicao) + " (" + esc(p.nome) + ")</option>";
    }).join("");

    var linhasUsuarios = state.usuarios.map(function (u) {
      var p = perfilPorId(u.perfil_id);
      var permitido = podeAlterar(ator, u);
      var motivo = u.id === ator.id ? "Sem auto-alteração" : (permitido ? "Permitido" : "Trava: nível igual ou superior");
      var badgeStatus = u.status === "ativo" ? "bg-emerald-100 text-emerald-800" :
        (u.status === "bloqueado" ? "bg-red-100 text-red-800" : "bg-sky-100 text-sky-800");
      return '<tr class="border-t border-slate-200">' +
        '<td class="py-2 px-3"><strong>' + esc(u.nome_exibicao) + '</strong><br><span class="text-xs text-slate-500">@' + esc(u.username) + '</span></td>' +
        '<td class="py-2 px-3 text-xs">' + esc(p.nome) + " (nível " + p.nivel + ")</td>" +
        '<td class="py-2 px-3"><span class="px-2 py-0.5 rounded text-xs font-semibold ' + badgeStatus + '">' + esc(u.status) + '</span>' +
          (u.motivo_bloqueio ? '<div class="text-[11px] text-slate-500 mt-0.5">' + esc(u.motivo_bloqueio) + (u.data_bloqueio ? " (" + esc(u.data_bloqueio) + " → " + esc(u.data_retorno || "∞") + ")" : "") + "</div>" : "") +
        "</td>" +
        '<td class="py-2 px-3 text-xs">' +
          '<button type="button" class="btn-discreto" ' + (permitido ? "" : "disabled style='opacity:0.45;cursor:not-allowed'") +
          ' data-action="alternar-status-usuario" data-uid="' + esc(u.id) + '">' +
          (permitido ? "Alternar status" : motivo) + "</button>" +
        "</td>" +
      "</tr>";
    }).join("");

    var lojasHtml = state.lojas.map(function (l) {
      var contatos = l.contatos.map(function (c) {
        return '<li class="text-xs text-slate-600"><strong>' + esc(c.tipo) + ":</strong> " + esc(c.valor) + "</li>";
      }).join("");
      var caps = l.capacidades.map(function (cap) {
        return '<span class="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-[11px]">' + esc(cap) + "</span>";
      }).join(" ");
      return '<div class="card p-4">' +
        '<h3 class="text-base font-bold m-0">' + esc(l.nome) + '</h3>' +
        '<p class="text-xs text-slate-600 mt-1">' + esc(l.endereco) + '</p>' +
        '<ul class="mt-2 pl-4 list-disc">' + contatos + '</ul>' +
        '<div class="mt-2 flex flex-wrap gap-1">' + caps + '</div>' +
      '</div>';
    }).join("");

    var auditoriaHtml = state.auditoria.map(function (a) {
      return '<li class="text-xs text-slate-600 py-1 border-b border-slate-100"><code>' + esc(a.data) + "</code> · <strong>@" + esc(a.ator) + "</strong>: " + esc(a.acao) + "</li>";
    }).join("");

    el.innerHTML =
      '<div class="card p-4">' +
        '<div class="flex flex-wrap items-center justify-between gap-2">' +
          '<div><h2 class="text-base font-bold m-0">Usuários, Perfis e Travas Hierárquicas (Fase 9)</h2>' +
          '<p class="text-xs text-slate-600 mt-1 m-0">Dono (raiz), múltiplos ADMs (sem mexer um no outro), Gerente e perfis configuráveis. Sem exclusão física.</p></div>' +
          '<label class="text-xs font-semibold">Simular sessão como: <select id="select-ator-rbac" class="field !w-auto !mt-0 text-xs">' + selectAtor + '</select></label>' +
        '</div>' +
        '<p class="text-xs text-slate-500 mt-2">Ativo agora: <strong>' + esc(ator.nome_exibicao) + '</strong> (' + esc(pAtor.nome) + ' · delegação: ' + (pAtor.podeDelegar ? "sim" : "não") + ')</p>' +
        '<div class="overflow-x-auto mt-3"><table class="w-full text-left text-sm"><thead><tr class="text-xs text-slate-500 uppercase"><th class="py-2 px-3">Usuário</th><th class="py-2 px-3">Perfil</th><th class="py-2 px-3">Status / Agendamento</th><th class="py-2 px-3">Governança</th></tr></thead><tbody>' + linhasUsuarios + '</tbody></table></div>' +
      '</div>' +
      '<div class="grid md:grid-cols-2 gap-4">' +
        '<div class="card p-4"><h2 class="text-base font-bold m-0">Log de Auditoria (Fase 9)</h2><ul class="mt-2 list-none p-0">' + auditoriaHtml + '</ul></div>' +
        '<div class="card p-4"><h2 class="text-base font-bold m-0">Nicho vs Lojas / Mapa de Lojas (Fase 10)</h2><p class="text-xs text-slate-600 mt-1">Nicho define o catálogo base; cada loja define endereço, contatos livres (sem máscara numérica) e capacidades ativas.</p><div class="grid gap-3 mt-3">' + lojasHtml + '</div></div>' +
      '</div>';
  }

  function decorarTabelaPainel() {
    var rows = document.querySelectorAll("#tabela-orcamentos-body tr");
    rows.forEach(function (tr) {
      var td = tr.querySelector("td");
      if (!td || td.dataset.tarjaAplicada) return;
      var codigo = td.textContent.trim();
      var meta = state.osMeta[codigo] || { codigo_os: codigo.replace("ORC-", "OS-"), sla: "verde", transf: null };
      var slaClass = meta.sla === "vermelho" ? "tarja-sla-vermelho" : (meta.sla === "amarelo" ? "tarja-sla-amarelo" : "tarja-sla-verde");
      var html = '<span class="tarja-codigo ' + slaClass + '" title="SLA">' + esc(meta.codigo_os || codigo) + "</span>";
      if (meta.transf === "ok") {
        html += ' <span class="tarja-codigo tarja-transf-ok">Transf. OK</span>';
      } else if (meta.transf === "fora") {
        html += ' <span class="tarja-codigo tarja-transf-fora">Transf. fora catálogo</span>';
      }
      td.innerHTML = html + '<div class="text-[11px] text-slate-500 mt-0.5">Origem: ' + esc(codigo) + "</div>";
      td.dataset.tarjaAplicada = "1";
    });
  }

  function renderOsFase10Panel() {
    var panel = $("os-fase10-panel");
    if (!panel) return;
    panel.innerHTML =
      '<div class="card p-4 sm:p-5 border-l-4 border-l-amber-500">' +
        '<div class="flex flex-wrap items-center justify-between gap-2">' +
          '<div>' +
            '<h2 class="text-base font-bold text-slate-900 m-0">Fluxo OS, Adicionais, Transferência e Reabertura (Prévia Fase 10)</h2>' +
            '<p class="text-xs text-slate-600 mt-1 m-0">Aprovar trava apenas o pacote aprovado (inclusive "Aprovado sem evidência"), mantendo dados do cliente e relato do bem.</p>' +
          '</div>' +
          '<div class="flex flex-wrap gap-2">' +
            '<button type="button" class="btn btn-secondary btn-sm" data-action="abrir-transferencia" data-modo="push">Transferir (Push)</button>' +
            '<button type="button" class="btn btn-secondary btn-sm" data-action="abrir-transferencia" data-modo="pull">Puxar OS (Pull)</button>' +
            '<button type="button" class="btn btn-secondary btn-sm" data-action="reabrir-os">Reabrir como nova OS</button>' +
          '</div>' +
        '</div>' +
        '<div class="grid sm:grid-cols-2 gap-3 mt-3 text-xs">' +
          '<div class="p-3 rounded bg-slate-50 border border-slate-200">' +
            '<strong>Execução por item &amp; Loja executora:</strong>' +
            '<label class="flex items-center gap-2 mt-2"><input type="checkbox" checked> Item 1 executado · Loja: <strong>Unidade Matriz</strong></label>' +
            '<label class="flex items-center gap-2 mt-1"><input type="checkbox"> Item 2 executado · Loja: <strong>Unidade Matriz</strong></label>' +
          '</div>' +
          '<div class="p-3 rounded bg-slate-50 border border-slate-200">' +
            '<strong>Serviços adicionais pós-aprovação:</strong>' +
            '<p class="mt-1 mb-2 text-slate-600">Permite adicionar itens após aprovação com novo ciclo de aprovação sem destravar o pacote inicial.</p>' +
            '<button type="button" class="btn-discreto" data-action="simular-adicional">+ Adicionar serviço pós-aprovação</button>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  function atualizarVisibilidadeSecoes() {
    var hash = location.hash || "#painel";
    var eq = $("tela-equipe-lojas");
    var seg = $("tela-seguranca");
    if (eq) eq.hidden = hash !== "#equipe-lojas";
    if (seg) seg.hidden = hash !== "#seguranca";
    if (hash === "#equipe-lojas") renderEquipeLojas();
    if (hash === "#seguranca") renderSeguranca();
    if (hash === "#painel") setTimeout(decorarTabelaPainel, 30);
    if (hash.indexOf("#orcamento") === 0) renderOsFase10Panel();
  }

  document.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-action]");
    if (!btn) return;
    var action = btn.getAttribute("data-action");

    if (action === "fechar-modal-preview") {
      document.querySelectorAll("#modal-personalizar-campos, #modal-transferencia, #modal-expiracao-5dias, #modal-token-nuvem").forEach(function (m) {
        m.hidden = true;
      });
    } else if (action === "simular-banner-15") {
      $("banner-expiracao-15").hidden = false;
    } else if (action === "fechar-banner-15") {
      $("banner-expiracao-15").hidden = true;
    } else if (action === "simular-popup-5") {
      $("modal-expiracao-5dias").hidden = false;
    } else if (action === "abrir-trocar-senha") {
      $("modal-expiracao-5dias").hidden = true;
      location.hash = "#seguranca";
      toast("Na versão instalada, abre a troca de senha na seção Segurança.");
    } else if (action === "usar-chave") {
      var idx = Number(btn.getAttribute("data-idx"));
      if (state.chaves[idx] && !state.chaves[idx].usada) {
        state.chaves[idx].usada = true;
        salvarState();
        renderSeguranca();
        toast("Chave descartável usada! Apenas esta deixou de valer.");
      }
    } else if (action === "regerar-chaves") {
      state.chaves = state.chaves.map(function (c, i) {
        return { codigo: "SC" + (i + 1) + "X-" + Math.floor(1000 + Math.random() * 8999), usada: false };
      });
      salvarState();
      renderSeguranca();
      toast("6 novas chaves descartáveis geradas (mostradas uma vez).");
    } else if (action === "simular-erro-login") {
      state.tentativasLogin += 1;
      if (state.tentativasLogin >= 3) state.bloqueadoLogin = true;
      salvarState();
      renderSeguranca();
    } else if (action === "resetar-login") {
      state.tentativasLogin = 0;
      state.bloqueadoLogin = false;
      salvarState();
      renderSeguranca();
    } else if (action === "alternar-status-usuario") {
      var uid = btn.getAttribute("data-uid");
      var alvo = state.usuarios.filter(function (u) { return u.id === uid; })[0];
      if (alvo) {
        alvo.status = alvo.status === "ativo" ? "bloqueado" : "ativo";
        alvo.motivo_bloqueio = alvo.status === "bloqueado" ? "Bloqueio administrativo (demo)" : "";
        salvarState();
        renderEquipeLojas();
        toast("Status de @" + alvo.username + " alterado para " + alvo.status + ".");
      }
    } else if (action === "personalizar-campos") {
      var escopo = btn.getAttribute("data-escopo") || "OS";
      var lista = (state.camposPersonalizados[escopo] || []).map(function (c) {
        return '<li class="py-1 border-b border-slate-100">' + esc(c.nome) + ' <span class="text-xs text-slate-500">(' + esc(c.tipo) + ")</span></li>";
      }).join("");
      $("conteudo-personalizar-campos").innerHTML =
        '<p class="text-xs text-slate-600 m-0">Escopo: <strong>' + esc(escopo) + '</strong> (sem tela espelhada em Configurações).</p>' +
        '<ul class="mt-2 list-none p-0">' + (lista || '<li class="text-xs text-slate-500">Nenhum campo extra.</li>') + "</ul>" +
        '<p class="text-xs text-slate-500 mt-3 m-0">Inclui suporte a campos de texto, seleção e <strong>anexo</strong>.</p>';
      $("modal-personalizar-campos").hidden = false;
    } else if (action === "abrir-transferencia") {
      var modo = btn.getAttribute("data-modo") || "push";
      var destino = state.lojas[1];
      $("conteudo-transferencia").innerHTML =
        '<p class="m-0">Modo: <strong>' + (modo === "pull" ? "Pull (requer login + senha de usuário autorizado)" : "Push (OS só sai da fila ativa ao ser aceita pelo destino)") + "</strong></p>" +
        '<div class="mt-3 p-3 rounded bg-amber-50 border border-amber-300 text-amber-950 text-xs">' +
          '<strong>Aviso de divergência de catálogo:</strong> Esta loja não possui todos os itens/categorias desta OS no catálogo ativo.' +
          '<div class="mt-2">Contatos de <strong>' + esc(destino.nome) + "</strong>: " +
          destino.contatos.map(function (c) { return esc(c.tipo) + ": " + esc(c.valor); }).join(" · ") +
          "</div>" +
        "</div>" +
        (modo === "pull" ? '<div class="mt-3 grid gap-2"><input class="field" placeholder="Usuário autorizado"><input class="field" type="password" placeholder="Senha"></div>' : "") +
        '<div class="flex gap-2 mt-4"><button type="button" class="btn btn-primary btn-sm" data-action="fechar-modal-preview">Transferir</button><button type="button" class="btn btn-secondary btn-sm" data-action="fechar-modal-preview">Cancelar</button></div>';
      $("modal-transferencia").hidden = false;
    } else if (action === "reabrir-os") {
      toast("Nova OS criada referenciando os_origem_id (a OS concluída permanece intacta).");
    } else if (action === "simular-adicional") {
      toast("Serviço adicional pós-aprovação incluído (aguardando novo ciclo de aprovação).");
    } else if (action === "abrir-token-nuvem") {
      var prov = btn.getAttribute("data-provider");
      $("conteudo-token-nuvem").innerHTML = prov === "gdrive"
        ? "<p>1. Acesse o Google Cloud Console e crie um projeto.<br>2. Ative a Google Drive API.<br>3. Gere credenciais OAuth2 e cole o token na tela de Nuvem (armazenado fora do ZIP).</p>"
        : "<p>1. Acesse o Portal Azure (App Registrations).<br>2. Conceda permissão <code>Files.ReadWrite</code>.<br>3. Gere o token e cole na tela de Nuvem (armazenado fora do ZIP).</p>";
      $("modal-token-nuvem").hidden = false;
    }
  });

  document.addEventListener("change", function (e) {
    if (e.target && e.target.id === "select-ator-rbac") {
      state.usuarioAtivoId = e.target.value;
      salvarState();
      renderEquipeLojas();
    }
  });

  window.addEventListener("hashchange", atualizarVisibilidadeSecoes);
  atualizarVisibilidadeSecoes();
})();

/* === Atualização Fases 9 e 10 (Notificações, Minhas OS, SLA 720h, Designação e Contratos) === */
(function () {
  var NOTIF_LIST = [
    { tipo: "SLA", texto: "OS-0003 está com SLA estourado (vermelho)." },
    { tipo: "Transferência", texto: "OS-0002 aguarda aceite (Push) na Unidade Zona Sul." },
    { tipo: "Contrato", texto: "Contrato CTR-2026-01 vence revisão periódica em 3 dias." }
  ];

  var CONTRATOS_MOCK = [
    { id: "CTR-2026-01", cliente: "Transportadora Horizonte", nicho: "Oficina Mecânica", loja: "Unidade Matriz", periodicidade: "Mensal", vigencia: "01/01/2026 a 31/12/2026", valor: "R$ 1.850,00", anterior: null },
    { id: "CTR-2026-02-V2", cliente: "Clínica Vida", nicho: "Refrigeração", loja: "Unidade Zona Sul", periodicidade: "Trimestral", vigencia: "01/07/2026 a 30/06/2027", valor: "R$ 920,00", anterior: "CTR-2026-02-V1" }
  ];

  function renderNotificacoes() {
    var lista = document.getElementById("lista-notificacoes");
    var badge = document.getElementById("badge-notificacoes");
    if (!lista || !badge) return;
    badge.textContent = String(NOTIF_LIST.length);
    lista.innerHTML = NOTIF_LIST.map(function (n) {
      return '<li class="p-2 rounded bg-slate-50 border border-slate-200"><strong class="text-slate-800">' + n.tipo + ":</strong> " + n.texto + "</li>";
    }).join("");
  }

  function renderContratos() {
    var el = document.getElementById("conteudo-contratos");
    if (!el) return;
    el.innerHTML = CONTRATOS_MOCK.map(function (c) {
      return '<div class="card p-4">' +
        '<div class="flex flex-wrap items-center justify-between gap-2">' +
          '<div><h2 class="text-base font-bold m-0">' + c.id + " · " + c.cliente + "</h2>" +
          '<p class="text-xs text-slate-600 mt-1 m-0">' + c.nicho + " · " + c.loja + " · Periodicidade: <strong>" + c.periodicidade + "</strong> · Vigência: " + c.vigencia + "</p>" +
          (c.anterior ? '<p class="text-[11px] text-slate-500 mt-1 m-0">Versão anterior vinculada: <code>' + c.anterior + "</code></p>" : "") +
          "</div>" +
          '<div class="flex flex-wrap gap-2">' +
            '<button type="button" class="btn btn-secondary btn-sm" data-action="versionar-contrato" data-cid="' + c.id + '">Nova versão</button>' +
            '<button type="button" class="btn btn-primary btn-sm" data-action="gerar-rascunho-contrato" data-cid="' + c.id + '">Gerar rascunho de OS</button>' +
          "</div>" +
        "</div>" +
      "</div>";
    }).join("");
  }

  function atualizarVisibilidadeContratos() {
    var sec = document.getElementById("tela-contratos");
    if (!sec) return;
    var ativo = (location.hash || "#painel") === "#contratos";
    sec.hidden = !ativo;
    if (ativo) renderContratos();
  }

  document.addEventListener("click", function (e) {
    var btnNotif = e.target.closest("#btn-usuario-notificacoes");
    var pop = document.getElementById("popover-notificacoes");
    if (btnNotif && pop) {
      pop.hidden = !pop.hidden;
      btnNotif.setAttribute("aria-expanded", String(!pop.hidden));
      return;
    }
    var actEl = e.target.closest("[data-action]");
    if (!actEl) return;
    var act = actEl.getAttribute("data-action");
    if (act === "fechar-notificacoes" && pop) {
      pop.hidden = true;
    } else if (act === "toggle-minhas-os") {
      var pressed = actEl.getAttribute("aria-pressed") === "true";
      actEl.setAttribute("aria-pressed", String(!pressed));
      actEl.classList.toggle("btn-primary", !pressed);
      actEl.classList.toggle("btn-secondary", pressed);
      localStorage.setItem("servicocerto.demo.minhas_os", String(!pressed));
    } else if (act === "versionar-contrato") {
      var toastEl = document.getElementById("toast");
      if (toastEl) { toastEl.textContent = "Nova versão gerada preservando contrato_anterior_id no histórico."; toastEl.hidden = false; }
    } else if (act === "gerar-rascunho-contrato") {
      var toastEl2 = document.getElementById("toast");
      if (toastEl2) { toastEl2.textContent = "Rascunho de OS criado sem número definitivo (tarja de contrato)."; toastEl2.hidden = false; }
    }
  });

  window.addEventListener("hashchange", atualizarVisibilidadeContratos);
  renderNotificacoes();
  atualizarVisibilidadeContratos();
})();

/* Menu mobile expansível via botão do usuário */
document.addEventListener("click", function (e) {
  var btnUser = e.target.closest("#btn-usuario-notificacoes");
  if (btnUser && window.innerWidth < 1024) {
    var nav = document.getElementById("nav-principal");
    if (nav) {
      nav.classList.toggle("hidden");
      nav.classList.toggle("flex");
    }
  }
  var navLink = e.target.closest("#nav-principal a");
  if (navLink && window.innerWidth < 1024) {
    var navEl = document.getElementById("nav-principal");
    if (navEl) {
      navEl.classList.add("hidden");
      navEl.classList.remove("flex");
    }
  }
});
