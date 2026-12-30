import { paymentApi, STORE_ID } from "@/lib/mercadopago";
import { deliverPayment } from "@/lib/deliver";

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ message: 'Método não permitido' });
  }

  const { paymentId } = req.query;
  if (!/^\d{1,20}$/.test(paymentId)) {
    return res.status(400).json({ message: 'ID do pagamento inválido' });
  }

  try {
    const payment = await paymentApi.get({ id: paymentId });

    if (payment.metadata?.store !== STORE_ID) {
      return res.status(404).json({ message: 'Pagamento não encontrado' });
    }

    let delivered = false;
    if (payment.status === 'approved') {
      try {
        await deliverPayment(payment);
        delivered = true;
      } catch (error) {
        console.error(`Erro ao entregar o pagamento ${paymentId}:`, error);
      }
    }

    return res.status(200).json({
      paymentId,
      status: payment.status,
      delivered,
      updatedAt: payment.date_last_updated
    });
  } catch (error) {
    console.error('Erro ao buscar status do pagamento:', error);
    return res.status(500).json({ message: 'Erro ao buscar status do pagamento' });
  }
}
