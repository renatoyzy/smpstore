import { paymentApi, STORE_ID } from "@/lib/mercadopago";
import { deliverPayment } from "@/lib/deliver";

/**
 * O Mercado Pago chama esta rota quando um pagamento muda de status.
 * O conteúdo do aviso não é confiável, então usamos só o id e consultamos
 * o pagamento direto no Mercado Pago. Respondendo erro, ele tenta de novo depois.
 */
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();

  const topic = req.body?.type || req.query.type || req.query.topic;
  const id = String(req.body?.data?.id || req.query['data.id'] || req.query.id || '');
  if (topic !== 'payment' || !/^\d{1,20}$/.test(id)) return res.status(200).end();

  let payment;
  try {
    payment = await paymentApi.get({ id });
  } catch (error) {
    if (error?.status === 404) return res.status(200).end();
    console.error('Erro ao consultar pagamento:', error);
    return res.status(500).end();
  }

  if (payment.status !== 'approved' || payment.metadata?.store !== STORE_ID)
    return res.status(200).end();

  try {
    await deliverPayment(payment);
    return res.status(200).end();
  } catch (error) {
    console.error(`Erro ao entregar o pagamento ${id}:`, error);
    return res.status(500).end();
  }
}
