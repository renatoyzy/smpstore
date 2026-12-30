import { Rcon } from "rcon-client";
import { STORE_ID } from "@/lib/mercadopago";
import { validateOrder } from "@/lib/order";

/**
 * Envia um comando ao servidor. Só pode ser usado aqui dentro:
 * nunca monte o comando com texto vindo direto do navegador.
 */
async function sendCommand(command) {
  const rcon = new Rcon({
    host: process.env.RCON_HOST,
    port: Number(process.env.RCON_PORT),
    password: process.env.RCON_PASSWORD,
    timeout: 5000,
  });
  rcon.on('error', err => console.error('Erro RCON:', err));

  await rcon.connect();
  try {
    return await rcon.send(command);
  } finally {
    await rcon.end().catch(() => {});
  }
}

async function sendDiscordNotification({ player, productName, amount, quantity, coupon }) {
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
  if (!webhookUrl) return;

  const fields = [
    { name: "Jogador", value: `\`${player}\``, inline: true },
    { name: "Produto", value: `\`${productName}\``, inline: true },
    { name: "Valor", value: `R$ ${Number(amount).toFixed(2)}`, inline: true },
  ];
  if (quantity > 1) fields.push({ name: "Quantidade", value: `${quantity}`, inline: true });
  if (coupon) fields.push({ name: "Cupom", value: `\`${coupon}\``, inline: true });

  await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(5000),
    body: JSON.stringify({
      embeds: [{
        title: "🛒 Nova compra no servidor!",
        color: 0x00FF00,
        fields,
        timestamp: new Date().toISOString(),
        footer: { text: "Experimento Social do Ei Mine - Minecraft de verdade!" }
      }]
    }),
  });
}

/**
 * Entrega um pagamento no servidor. Recebe o pagamento consultado no Mercado Pago,
 * então jogador, produto e quantidade são os que foram realmente pagos.
 *
 * Pode ser chamado várias vezes para o mesmo pagamento: o servidor guarda os
 * pagamentos já entregues (loja_pagamentos.sk) e não entrega de novo.
 *
 * Lança erro se o servidor não confirmar, para que a entrega seja tentada outra vez.
 */
export async function deliverPayment(payment) {
  if (payment.status !== 'approved') throw new Error('Pagamento não aprovado');
  if (payment.metadata?.store !== STORE_ID) throw new Error('Pagamento não é desta loja');

  const order = validateOrder(payment.metadata);
  if (order.error) throw new Error(order.error);
  const { product, player, quantity } = order;

  const response = await sendCommand(
    `smpstorepay ${payment.id} ${product.id} ${player} ${quantity}`
  );

  if (response.includes('LOJA_JA_ENTREGUE')) return;
  if (!response.includes('LOJA_ENTREGUE'))
    throw new Error(`O servidor não confirmou a entrega: ${response}`);

  try {
    await sendDiscordNotification({
      player,
      productName: product.name,
      amount: payment.transaction_amount,
      quantity,
      coupon: payment.metadata.coupon,
    });
  } catch (err) {
    // O VIP já foi entregue: falha no aviso não pode virar falha na entrega
    console.error('Erro ao avisar no Discord:', err);
  }
}
