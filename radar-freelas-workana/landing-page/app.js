(() => {
  const form = document.getElementById("briefing-form");
  const selectService = document.getElementById("service_slug");
  const feedback = document.getElementById("form-feedback");
  const submitBtn = document.getElementById("submit-btn");
  const modeIndicator = document.getElementById("mode-indicator");

  const endpoint =
    (window.FREELA_CONFIG && typeof window.FREELA_CONFIG.SUBMIT_LEAD_URL === "string"
      ? window.FREELA_CONFIG.SUBMIT_LEAD_URL.trim()
      : "");

  if (modeIndicator) {
    modeIndicator.textContent = endpoint
      ? "Envio conectado ao Supabase + alerta no Telegram."
      : "Modo preview local: envios são simulados sem gravar no banco.";
  }

  // Botões dos cards que pré-selecionam o pacote e rolam até o briefing
  document.querySelectorAll("[data-select-service]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const slug = btn.getAttribute("data-select-service");
      if (slug && selectService) {
        selectService.value = slug;
      }
      const target = document.getElementById("briefing");
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      const nomeInput = document.getElementById("cliente_nome");
      if (nomeInput) {
        setTimeout(() => nomeInput.focus(), 350);
      }
    });
  });

  // Alternância entre Só Relatório (R$ 890) e Combo + Painel (R$ 1.390)
  const relatorioModes = {
    base: {
      slug: "relatorio-automatico",
      title: "Relatório Automático no WhatsApp ou E-mail",
      desc: "Receba o fechamento diário ou semanal de vendas e financeiro pronto no celular, sem montar planilha.",
      price: "R$ 890",
      deadline: "3 dias úteis",
      ctaText: "Solicitar Relatório",
      bullets: [
        "Extração automática de 1 fonte (Sheets, ERP, CRM ou banco)",
        "Disparo diário ou semanal pronto no WhatsApp ou e-mail",
        "Até 6 indicadores principais de negócio",
        "Vídeo demonstrando o disparo real antes da parcela final",
      ],
    },
    combo: {
      slug: "relatorio-mais-painel",
      title: "Combo: Relatório Automático + Painel Visual",
      desc: "Resumo automático no WhatsApp/e-mail mais um painel visual limpo para acompanhar os números quando quiser.",
      price: "R$ 1.390",
      deadline: "4 dias úteis",
      ctaText: "Solicitar Combo + Painel",
      bullets: [
        "Tudo do pacote Relatório Automático",
        "1 painel visual limpo com até 6 indicadores em base estruturada",
        "Entrega do arquivo/acesso editável ao cliente",
        "1 rodada de ajustes assíncronos após a entrega",
      ],
    },
  };

  const modeButtons = document.querySelectorAll("[data-relatorio-mode]");
  const relTitle = document.getElementById("relatorio-title");
  const relDesc = document.getElementById("relatorio-desc");
  const relPrice = document.getElementById("relatorio-price");
  const relDeadline = document.getElementById("relatorio-deadline");
  const relIncluded = document.getElementById("relatorio-included");
  const relCta = document.getElementById("relatorio-cta");

  modeButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const modeKey = btn.getAttribute("data-relatorio-mode");
      const cfg = modeKey ? relatorioModes[modeKey] : null;
      if (!cfg) return;

      modeButtons.forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");

      if (relTitle) relTitle.textContent = cfg.title;
      if (relDesc) relDesc.textContent = cfg.desc;
      if (relPrice) relPrice.textContent = cfg.price;
      if (relDeadline) relDeadline.textContent = cfg.deadline;
      if (relCta) {
        relCta.textContent = cfg.ctaText;
        relCta.setAttribute("data-select-service", cfg.slug);
      }
      if (relIncluded) {
        relIncluded.innerHTML = "";
        cfg.bullets.forEach((text) => {
          const li = document.createElement("li");
          li.textContent = text;
          relIncluded.appendChild(li);
        });
      }
    });
  });

  function showFeedback(message, type) {
    if (!feedback) return;
    feedback.textContent = message;
    feedback.className = `form-feedback ${type === "error" ? "is-error" : "is-success"}`;
  }

  function clearFeedback() {
    if (!feedback) return;
    feedback.textContent = "";
    feedback.className = "form-feedback";
  }

  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      clearFeedback();

      const data = new FormData(form);
      const payload = {
        service_slug: String(data.get("service_slug") || "").trim(),
        cliente_nome: String(data.get("cliente_nome") || "").trim(),
        cliente_contato: String(data.get("cliente_contato") || "").trim(),
        ferramentas_atuais: String(data.get("ferramentas_atuais") || "").trim(),
        descricao: String(data.get("descricao") || "").trim(),
        website: String(data.get("website") || "").trim(),
      };

      if (payload.cliente_nome.length < 2) {
        showFeedback("Informe seu nome para eu saber quem chamar.", "error");
        return;
      }
      if (payload.cliente_contato.length < 5) {
        showFeedback("Informe um WhatsApp ou e-mail válido para retorno.", "error");
        return;
      }
      if (payload.descricao.length < 15) {
        showFeedback("Descreva o gargalo com pelo menos 15 caracteres.", "error");
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Enviando briefing...";
      }

      try {
        if (!endpoint) {
          await new Promise((resolve) => setTimeout(resolve, 500));
          showFeedback(
            `Preview local: briefing de "${payload.cliente_nome}" (${payload.service_slug}) validado com sucesso! Em produção, ele vai direto para o Supabase e Telegram.`,
            "success",
          );
          form.reset();
          return;
        }

        const resp = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        const result = await resp.json().catch(() => ({}));
        if (!resp.ok || !result.ok) {
          showFeedback(
            result.error || "Não foi possível enviar agora. Tente novamente em instantes.",
            "error",
          );
          return;
        }

        showFeedback(
          "Briefing recebido! Vou analisar o escopo e te responder ainda hoje no contato informado.",
          "success",
        );
        form.reset();
      } catch {
        showFeedback("Falha de conexão ao enviar. Verifique sua internet e tente novamente.", "error");
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = "Enviar briefing para análise";
        }
      }
    });
  }
})();
