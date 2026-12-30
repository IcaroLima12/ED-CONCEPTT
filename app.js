const $ = id => document.getElementById(id);
const R = value => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const builder = $("montar");
let cart = [];

try {
  cart = JSON.parse(localStorage.getItem("ed-conceptt-cart")) || [];
} catch {
  cart = [];
}

function choiceOptions(containerId, items, type) {
  $(containerId).innerHTML = items.map((item, index) =>
    `<label><input type="${type}" name="${containerId}" value="${item}" ${type === "radio" && index === 0 ? "checked" : ""}><span>${item}</span></label>`
  ).join("");
}

choiceOptions("tamanhos", TAMANHOS.map(item => item[0]), "radio");
choiceOptions("acompanhamentos", ACOMPANHAMENTOS, "checkbox");
choiceOptions("frutas", FRUTAS, "checkbox");
choiceOptions("adicionais", ADICIONAIS, "checkbox");

TAMANHOS.forEach(([name, price], index) => {
  $("tamanhos").children[index].querySelector("span").append(` · ${R(price)}`);
});

$("limite-frutas").textContent = `(até ${MAX_FRUTAS})`;
$("preco-adicional").textContent = `(+ ${R(PRECO_ADICIONAL)} cada)`;

const checkedValues = name =>
  [...builder.querySelectorAll(`input[name="${name}"]:checked`)].map(input => input.value);

function currentItem() {
  const sizeName = checkedValues("tamanhos")[0];
  const size = TAMANHOS.find(item => item[0] === sizeName);
  const extras = checkedValues("adicionais");

  return {
    tamanho: sizeName,
    acompanhamentos: checkedValues("acompanhamentos"),
    frutas: checkedValues("frutas"),
    adicionais: extras,
    preco: size[1] + extras.length * PRECO_ADICIONAL
  };
}

function updateBuilder() {
  const selectedFruits = checkedValues("frutas").length;
  builder.querySelectorAll('input[name="frutas"]').forEach(input => {
    input.disabled = selectedFruits >= MAX_FRUTAS && !input.checked;
  });
  $("parcial").textContent = R(currentItem().preco);
}

function describeItem(item) {
  return [
    `Açaí ${item.tamanho}`,
    item.acompanhamentos.length && `Complementos: ${item.acompanhamentos.join(", ")}`,
    item.frutas.length && `Frutas: ${item.frutas.join(", ")}`,
    item.adicionais.length && `Caldas/adicionais: ${item.adicionais.join(", ")}`
  ].filter(Boolean);
}

const cartTotal = () => cart.reduce((sum, item) => sum + item.preco, 0);

function renderCart() {
  $("itens").innerHTML = cart.length
    ? cart.map((item, index) => `
      <article class="cart-item">
        <p>${describeItem(item).join("<br>")}<br><strong>${R(item.preco)}</strong></p>
        <button type="button" class="remove-item" data-remove="${index}" aria-label="Remover item">Remover</button>
      </article>`).join("")
    : `<p class="empty-cart">Seu pedido está vazio.<br>Monte seu primeiro açaí!</p>`;

  $("subtotal").textContent = R(cartTotal());
  $("cart-count").textContent = `${cart.length} ${cart.length === 1 ? "item" : "itens"}`;

  try {
    localStorage.setItem("ed-conceptt-cart", JSON.stringify(cart));
  } catch {}
}

$("itens").addEventListener("click", event => {
  const button = event.target.closest("[data-remove]");
  if (!button) return;
  cart.splice(Number(button.dataset.remove), 1);
  renderCart();
});

builder.addEventListener("change", updateBuilder);

builder.onsubmit = event => {
  event.preventDefault();
  cart.push(currentItem());
  builder.reset();
  updateBuilder();
  renderCart();
  $("aviso").textContent = "";
  $("carrinho").scrollIntoView({ behavior: "smooth", block: "start" });
};

$("pagamento").addEventListener("change", event => {
  $("troco-field").hidden = event.target.value !== "Dinheiro";
});

document.querySelectorAll('input[name="modalidade"]').forEach(input => {
  input.addEventListener("change", updateModalidade);
});

function updateModalidade() {
  const delivery = document.querySelector('input[name="modalidade"]:checked').value === "Entrega";
  $("address-fields").hidden = !delivery;
  $("address-fields").querySelectorAll("input").forEach(input => {
    input.required = delivery;
  });
  $("delivery-note").textContent = delivery
    ? `Entrega: ${LOJA.taxaEntrega}`
    : "Retirada no endereço informado nesta página.";
}

$("entrega").addEventListener("submit", event => {
  event.preventDefault();
  if (!cart.length) {
    $("aviso").textContent = "Adicione pelo menos um item ao pedido.";
    return;
  }

  const data = Object.fromEntries(new FormData(event.currentTarget));
  if (!data.nome.trim()) {
    $("aviso").textContent = "Informe seu nome.";
    return;
  }
  if (data.modalidade === "Entrega" && (!data.endereco || !data.endereco.trim())) {
    $("aviso").textContent = "Informe o endereço de entrega.";
    return;
  }

  const lines = [
    "*Novo pedido - Ed Conceptt*", "",
    ...cart.map((item, index) => [
      `${index + 1}) ${describeItem(item).join("\n")}`,
      `${R(item.preco)}`
    ].join("\n")),
    "",
    `*Total dos produtos:* ${R(cartTotal())}`,
    `*Forma de recebimento:* ${data.modalidade}`,
    `Nome: ${data.nome}`,
    data.modalidade === "Entrega" && `Endereço: ${data.endereco}`,
    data.modalidade === "Entrega" && data.referencia && `Referência: ${data.referencia}`,
    `Pagamento: ${data.pagamento}`,
    data.pagamento === "Dinheiro" && data.troco && `Troco para: ${data.troco}`,
    data.obs && `Observações: ${data.obs}`
  ].filter(Boolean).join("\n");

  const url = `https://wa.me/${LOJA.whatsapp}?text=${encodeURIComponent(lines)}`;
  window.open(url, "_blank", "noopener");
});

function renderQuickOrders() {
  $("maisPedidos").innerHTML = MAIS_PEDIDOS.map((item, index) => `
    <article class="quick-card">
      <img src="${item.imagem}" alt="${item.titulo}">
      <div class="quick-card-body">
        <div><h3>${item.titulo}</h3><p>${item.descricao}</p></div>
        <strong>${R(item.preco)}</strong>
      </div>
      <button type="button" class="quick-add" data-quick="${index}">Adicionar</button>
    </article>
  `).join("");

  $("maisPedidos").addEventListener("click", event => {
    const button = event.target.closest("[data-quick]");
    if (!button) return;
    const item = MAIS_PEDIDOS[Number(button.dataset.quick)];
    cart.push({
      tamanho: item.tamanho,
      acompanhamentos: [],
      frutas: [],
      adicionais: [],
      preco: item.preco
    });
    renderCart();
    $("carrinho").scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

function renderCombos() {
  if (!COMBOS.length) {
    $("combosGrid").innerHTML = `<p class="empty-combos">Os combos serão publicados quando os preços forem confirmados.</p>`;
    return;
  }

  $("combosGrid").innerHTML = COMBOS.map((combo, index) => `
    <article class="combo-card">
      <p class="eyebrow">COMBO ${String(index + 1).padStart(2, "0")}</p>
      <h3>${combo.nome}</h3>
      <p>${combo.descricao}</p>
      <strong>${R(combo.preco)}</strong>
      <button type="button" data-combo="${index}">Adicionar combo</button>
    </article>
  `).join("");

  $("combosGrid").addEventListener("click", event => {
    const button = event.target.closest("[data-combo]");
    if (!button) return;
    const combo = COMBOS[Number(button.dataset.combo)];
    cart.push({
      tamanho: `Combo ${combo.nome}`,
      acompanhamentos: [],
      frutas: [],
      adicionais: [],
      preco: combo.preco
    });
    renderCart();
    $("carrinho").scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

function renderStoreInfo() {
  $("loja-endereco").textContent = LOJA.endereco;
  $("loja-horario").textContent = LOJA.horario;
  $("loja-entrega").textContent = LOJA.taxaEntrega;
  $("map-link").href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(LOJA.endereco)}`;
  $("whatsapp-link").href = `https://wa.me/${LOJA.whatsapp}`;
  $("whatsapp-link").textContent = `WhatsApp · ${LOJA.whatsapp.replace("55", "+55 ")}`;
  $("instagram-link").href = `https://instagram.com/${LOJA.instagram}`;
  $("instagram-link").textContent = `Instagram · @${LOJA.instagram}`;
  $("floating-whatsapp").href = `https://wa.me/${LOJA.whatsapp}`;

  const now = new Date();
  const hour = Number(new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    hourCycle: "h23",
    timeZone: "America/Recife"
  }).format(now));
  const open = hour >= LOJA.abre && hour < LOJA.fecha;
  $("status").textContent = open ? "Aberto agora" : `Fechado · abre às ${LOJA.abre}h`;
  $("status").classList.toggle("open", open);
}

renderQuickOrders();
renderCombos();
renderStoreInfo();
updateBuilder();
updateModalidade();
renderCart();
